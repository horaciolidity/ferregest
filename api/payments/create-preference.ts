import type { IncomingMessage, ServerResponse } from 'http';

type Req = IncomingMessage & {
  method?: string;
  body?: Record<string, unknown> | string;
};
type Res = ServerResponse & {
  status: (code: number) => Res;
  json: (data: unknown) => void;
};

function parseBody(body: Req['body']): Record<string, unknown> {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      return JSON.parse(body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return body;
}

function resolveAppUrl(req: Req): string {
  if (process.env.APP_URL && process.env.APP_URL.startsWith('http')) {
    return process.env.APP_URL.replace(/\/+$/, '');
  }
  const protoHeader = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (host) {
    return `${protoHeader}://${host}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return 'http://localhost:3000';
}

export default async function handler(req: Req, res: Res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Método no permitido.' });
    return;
  }

  const body = parseBody(req.body);
  const tenantId = String(body.tenantId || '').trim();
  const tenantName = String(body.tenantName || tenantId).trim();
  const planId = String(body.planId || '').trim();
  const planTitle = String(body.planTitle || planId).trim();
  const amountArs = Number(body.amountArs);
  const billingCycle = body.billingCycle === 'annual' ? 'annual' : 'monthly';
  const payerEmail = body.payerEmail ? String(body.payerEmail).trim() : '';

  if (!tenantId || !planId || !Number.isFinite(amountArs) || amountArs <= 0) {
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
    const appUrl = resolveAppUrl(req);
    const externalRef = `${tenantId}:${planId}:${Date.now()}`;
    const isHttps = appUrl.startsWith('https://');

    const payload: Record<string, unknown> = {
      items: [
        {
          id: planId,
          title: `FerreGest ${planTitle} (${billingCycle === 'annual' ? 'Anual' : 'Mensual'}) - ${tenantName}`,
          quantity: 1,
          currency_id: 'ARS',
          unit_price: amountArs,
        },
      ],
      external_reference: externalRef,
      notification_url: `${appUrl}/api/payments/webhook`,
      back_urls: {
        success: `${appUrl}/?payment=return&ref=${encodeURIComponent(externalRef)}`,
        failure: `${appUrl}/?payment=failure&ref=${encodeURIComponent(externalRef)}`,
        pending: `${appUrl}/?payment=pending&ref=${encodeURIComponent(externalRef)}`,
      },
    };

    if (payerEmail) {
      payload.payer = { email: payerEmail };
    }
    if (isHttps) {
      payload.auto_return = 'approved';
    }

    const mpResponse = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!mpResponse.ok) {
      const errText = await mpResponse.text();
      console.error('Mercado Pago API error:', mpResponse.status, errText);
      res.status(502).json({
        error: 'Mercado Pago rechazó la creación de la preferencia. Revisá que MP_ACCESS_TOKEN sea válido.',
      });
      return;
    }

    const preference = (await mpResponse.json()) as {
      id?: string;
      init_point?: string;
      sandbox_init_point?: string;
    };

    res.status(200).json({
      preferenceId: preference.id,
      initPoint: preference.init_point || preference.sandbox_init_point,
      externalReference: externalRef,
    });
  } catch (err) {
    console.error('Error creating MP preference:', err);
    res.status(500).json({ error: 'Error interno al conectar con Mercado Pago.' });
  }
}
