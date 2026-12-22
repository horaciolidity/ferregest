import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// In-memory store for processed webhook IDs (idempotency guard)
const processedWebhooks = new Set<string>();

// In-memory scrypt-hashed register admin PIN per tenant (fallback when env REGISTER_ADMIN_PIN is unset)
const claimedTenantPins = new Map<string, { salt: string; hash: string }>();

function hashPin(pin: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

function timingSafeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'ferregest-api' });
});

// Check backend integration readiness (returns booleans only, never secrets)
app.get('/api/integrations/status', (_req, res) => {
  res.json({
    mercadoPagoConfigured: Boolean(process.env.MP_ACCESS_TOKEN),
    webhookSecretConfigured: Boolean(process.env.MP_WEBHOOK_SECRET),
    registerPinEnvConfigured: Boolean(process.env.REGISTER_ADMIN_PIN),
    arcaEnvironment: process.env.ARCA_ENVIRONMENT || 'homologation',
    arcaConfigured: Boolean(process.env.ARCA_CERT_PATH && process.env.ARCA_KEY_PATH),
  });
});

// Verify or configure admin PIN required to create/enable new cash registers
app.get('/api/registers/pin-status', (req, res) => {
  const tenantId = String(req.query.tenantId || '').trim();
  if (!tenantId || !/^[a-zA-Z0-9_-]{1,128}$/.test(tenantId)) {
    res.status(400).json({ error: 'Identificador de comercio inválido.' });
    return;
  }
  const hasEnvPin = Boolean(process.env.REGISTER_ADMIN_PIN);
  const hasClaimedPin = claimedTenantPins.has(tenantId);
  res.json({
    configured: hasEnvPin || hasClaimedPin,
    source: hasEnvPin ? 'environment' : hasClaimedPin ? 'tenant' : 'unset',
  });
});

app.post('/api/registers/setup-pin', (req, res) => {
  const tenantId = String(req.body?.tenantId || '').trim();
  const pin = String(req.body?.pin || '').trim();

  if (!tenantId || !/^[a-zA-Z0-9_-]{1,128}$/.test(tenantId)) {
    res.status(400).json({ error: 'Identificador de comercio inválido.' });
    return;
  }
  if (pin.length < 4 || pin.length > 24) {
    res.status(400).json({ error: 'La clave debe tener entre 4 y 24 caracteres.' });
    return;
  }
  if (process.env.REGISTER_ADMIN_PIN) {
    res.status(409).json({ error: 'La clave maestra ya está configurada en variables de entorno del servidor.' });
    return;
  }
  if (claimedTenantPins.has(tenantId)) {
    res.status(409).json({ error: 'Ya existe una clave maestra configurada para este comercio.' });
    return;
  }

  claimedTenantPins.set(tenantId, hashPin(pin));
  res.json({ ok: true, message: 'Clave maestra configurada y cifrada correctamente.' });
});

app.post('/api/registers/verify-pin', (req, res) => {
  const tenantId = String(req.body?.tenantId || '').trim();
  const pin = String(req.body?.pin || '').trim();

  if (!tenantId || !/^[a-zA-Z0-9_-]{1,128}$/.test(tenantId)) {
    res.status(400).json({ error: 'Identificador de comercio inválido.' });
    return;
  }
  if (!pin) {
    res.status(400).json({ error: 'Ingresa la clave de administrador.' });
    return;
  }

  const envPin = process.env.REGISTER_ADMIN_PIN;
  if (envPin) {
    const valid = timingSafeMatch(pin, envPin);
    if (!valid) {
      res.status(403).json({ authorized: false, error: 'Clave de administrador incorrecta.' });
      return;
    }
    res.json({ authorized: true });
    return;
  }

  const stored = claimedTenantPins.get(tenantId);
  if (!stored) {
    res.status(428).json({
      authorized: false,
      needsSetup: true,
      error: 'Configura primero la clave maestra de administrador para habilitar cajas.',
    });
    return;
  }

  const candidate = hashPin(pin, stored.salt);
  const valid = timingSafeMatch(candidate.hash, stored.hash);
  if (!valid) {
    res.status(403).json({ authorized: false, error: 'Clave de administrador incorrecta.' });
    return;
  }
  res.json({ authorized: true });
});

// Mercado Pago preference creation (server-side only — never exposes MP_ACCESS_TOKEN)
app.post('/api/payments/create-preference', async (req, res) => {
  const { tenantId, tenantName, planId, planTitle, amountArs, billingCycle, payerEmail } = req.body || {};

  if (!tenantId || !planId || typeof amountArs !== 'number' || amountArs <= 0) {
    res.status(400).json({ error: 'Datos de suscripción inválidos para generar el pago.' });
    return;
  }

  const accessToken = process.env.MP_ACCESS_TOKEN;
  if (!accessToken) {
    res.status(503).json({
      error: 'Mercado Pago aún no está configurado en el servidor (falta MP_ACCESS_TOKEN).',
      configured: false,
    });
    return;
  }

  try {
    const appUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const externalRef = `${tenantId}:${planId}:${Date.now()}`;

    const mpResponse = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        items: [
          {
            id: String(planId),
            title: `FerreGest ${String(planTitle || planId)} (${billingCycle === 'annual' ? 'Anual' : 'Mensual'}) - ${String(tenantName || tenantId)}`,
            quantity: 1,
            currency_id: 'ARS',
            unit_price: Number(amountArs),
          },
        ],
        payer: payerEmail ? { email: String(payerEmail) } : undefined,
        external_reference: externalRef,
        notification_url: `${appUrl}/api/payments/webhook`,
        back_urls: {
          success: `${appUrl}/?payment=return&ref=${encodeURIComponent(externalRef)}`,
          failure: `${appUrl}/?payment=failure&ref=${encodeURIComponent(externalRef)}`,
          pending: `${appUrl}/?payment=pending&ref=${encodeURIComponent(externalRef)}`,
        },
        auto_return: 'approved',
      }),
    });

    if (!mpResponse.ok) {
      const errText = await mpResponse.text();
      console.error('Mercado Pago API error:', mpResponse.status, errText);
      res.status(502).json({ error: 'No se pudo generar el enlace de pago en Mercado Pago.' });
      return;
    }

    const preference = (await mpResponse.json()) as { id?: string; init_point?: string; sandbox_init_point?: string };
    res.json({
      preferenceId: preference.id,
      initPoint: preference.init_point || preference.sandbox_init_point,
      externalReference: externalRef,
    });
  } catch (err) {
    console.error('Error creating MP preference:', err);
    res.status(500).json({ error: 'Error interno al conectar con Mercado Pago.' });
  }
});

// Mercado Pago Webhook with signature check, idempotency, and direct payment lookup
app.post('/api/payments/webhook', async (req, res) => {
  const paymentId = String(req.body?.data?.id || req.query['data.id'] || req.query.id || '').trim();
  const topic = String(req.body?.type || req.query.topic || req.query.type || '').trim();

  if (!paymentId) {
    res.status(400).json({ error: 'Falta identificador de pago.' });
    return;
  }

  // Optional HMAC signature verification when MP_WEBHOOK_SECRET is configured
  const webhookSecret = process.env.MP_WEBHOOK_SECRET;
  if (webhookSecret) {
    const xSignature = String(req.headers['x-signature'] || '');
    const xRequestId = String(req.headers['x-request-id'] || '');
    const tsMatch = xSignature.match(/ts=([^,]+)/);
    const v1Match = xSignature.match(/v1=([^,]+)/);
    if (!tsMatch || !v1Match) {
      res.status(401).json({ error: 'Firma de webhook ausente o inválida.' });
      return;
    }
    const manifest = `id:${paymentId};request-id:${xRequestId};ts:${tsMatch[1]};`;
    const expected = crypto.createHmac('sha256', webhookSecret).update(manifest).digest('hex');
    if (!timingSafeMatch(expected, v1Match[1])) {
      res.status(401).json({ error: 'Firma HMAC de webhook inválida.' });
      return;
    }
  }

  const dedupeKey = `${topic}:${paymentId}`;
  if (processedWebhooks.has(dedupeKey)) {
    res.status(200).json({ ok: true, duplicate: true });
    return;
  }

  const accessToken = process.env.MP_ACCESS_TOKEN;
  if (!accessToken) {
    res.status(202).json({ ok: true, note: 'Webhook recibido; configure MP_ACCESS_TOKEN para verificar el pago.' });
    return;
  }

  try {
    // Verify directly against Mercado Pago API (never trust URL params or payload alone)
    const lookupRes = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!lookupRes.ok) {
      console.error('MP lookup failed:', lookupRes.status);
      res.status(502).json({ error: 'No se pudo verificar el pago con Mercado Pago.' });
      return;
    }

    const payment = (await lookupRes.json()) as {
      id?: number;
      status?: string;
      transaction_amount?: number;
      currency_id?: string;
      external_reference?: string;
    };

    processedWebhooks.add(dedupeKey);
    res.status(200).json({
      ok: true,
      verified: true,
      paymentId: payment.id,
      status: payment.status,
      amount: payment.transaction_amount,
      externalReference: payment.external_reference,
    });
  } catch (err) {
    console.error('Webhook verification error:', err);
    res.status(500).json({ error: 'Error verificando pago.' });
  }
});

// Check live payment status on Mercado Pago (server-side proxy)
app.get('/api/payments/status/:paymentId', async (req, res) => {
  const paymentId = String(req.params.paymentId || '').trim();
  if (!/^\d{1,32}$/.test(paymentId)) {
    res.status(400).json({ error: 'ID de pago inválido.' });
    return;
  }
  const accessToken = process.env.MP_ACCESS_TOKEN;
  if (!accessToken) {
    res.status(503).json({ error: 'Mercado Pago no configurado en el servidor.' });
    return;
  }
  try {
    const lookupRes = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!lookupRes.ok) {
      res.status(lookupRes.status).json({ error: 'No se encontró el pago en Mercado Pago.' });
      return;
    }
    const payment = (await lookupRes.json()) as {
      id?: number;
      status?: string;
      status_detail?: string;
      transaction_amount?: number;
      date_approved?: string;
      external_reference?: string;
    };
    res.json({
      id: payment.id,
      status: payment.status,
      statusDetail: payment.status_detail,
      amount: payment.transaction_amount,
      dateApproved: payment.date_approved,
      externalReference: payment.external_reference,
    });
  } catch (err) {
    console.error('Error checking MP status:', err);
    res.status(500).json({ error: 'Error al consultar estado de pago.' });
  }
});

const DEFAULT_SEO_ORIGIN = 'https://ais-pre-likohazrjtyub2hcn6nwqc-528359549511.us-east1.run.app';

function resolveSafeOrigin(req: express.Request): string {
  const candidate = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).trim();
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
  } catch {
    // Fallback to default origin if malformed
  }
  return DEFAULT_SEO_ORIGIN;
}

function injectSeoOrigin(html: string, req: express.Request): string {
  const origin = resolveSafeOrigin(req);
  return html.replaceAll(DEFAULT_SEO_ORIGIN, origin);
}

async function start() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    const indexPath = path.resolve(__dirname, 'index.html');
    app.get(['/', '/index.html'], async (req, res, next) => {
      try {
        const raw = await fs.promises.readFile(indexPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, raw);
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(injectSeoOrigin(transformed, req));
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const distIndexPath = path.join(distPath, 'index.html');
    const cachedHtml = fs.existsSync(distIndexPath)
      ? fs.readFileSync(distIndexPath, 'utf-8')
      : null;

    app.use(express.static(distPath, { index: false }));
    app.get('*', (req, res) => {
      if (cachedHtml) {
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(injectSeoOrigin(cachedHtml, req));
      } else {
        res.sendFile(distIndexPath);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FerreGest server listening on http://localhost:${PORT}`);
  });
}

start();
