import crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';

type Req = IncomingMessage & {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
  body?: Record<string, unknown> | string;
};
type Res = ServerResponse & {
  status: (code: number) => Res;
  json: (data: unknown) => void;
};

function timingSafeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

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

export default async function handler(req: Req, res: Res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Método no permitido.' });
    return;
  }

  const body = parseBody(req.body);
  const dataObj = body.data as Record<string, unknown> | undefined;
  const qDataId = req.query?.['data.id'];
  const qId = req.query?.id;
  const paymentId = String(
    dataObj?.id || (Array.isArray(qDataId) ? qDataId[0] : qDataId) || (Array.isArray(qId) ? qId[0] : qId) || ''
  ).trim();

  if (!paymentId) {
    res.status(400).json({ error: 'Falta identificador de pago.' });
    return;
  }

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

  const accessToken = process.env.MP_ACCESS_TOKEN;
  if (!accessToken) {
    res.status(202).json({
      ok: true,
      note: 'Webhook recibido; configure MP_ACCESS_TOKEN para verificar el pago.',
    });
    return;
  }

  try {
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
      external_reference?: string;
    };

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
}
