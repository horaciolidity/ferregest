import type { IncomingMessage, ServerResponse } from 'http';

type Req = IncomingMessage & {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
};
type Res = ServerResponse & {
  status: (code: number) => Res;
  json: (data: unknown) => void;
};

export default async function handler(req: Req, res: Res) {
  if (req.method && req.method !== 'GET') {
    res.status(405).json({ error: 'Método no permitido.' });
    return;
  }

  const rawId = req.query?.paymentId;
  const paymentId = String(Array.isArray(rawId) ? rawId[0] : rawId || '').trim();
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

    res.status(200).json({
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
}
