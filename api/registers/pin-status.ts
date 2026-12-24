import type { IncomingMessage, ServerResponse } from 'http';

type Req = IncomingMessage & {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
};
type Res = ServerResponse & {
  status: (code: number) => Res;
  json: (data: unknown) => void;
};

export default function handler(req: Req, res: Res) {
  if (req.method && req.method !== 'GET') {
    res.status(405).json({ error: 'Método no permitido.' });
    return;
  }

  const rawTenant = req.query?.tenantId;
  const tenantId = String(Array.isArray(rawTenant) ? rawTenant[0] : rawTenant || '').trim();
  if (!tenantId || !/^[a-zA-Z0-9_-]{1,128}$/.test(tenantId)) {
    res.status(400).json({ error: 'Identificador de comercio inválido.' });
    return;
  }

  const hasEnvPin = Boolean(process.env.REGISTER_ADMIN_PIN);
  res.status(200).json({
    configured: hasEnvPin,
    source: hasEnvPin ? 'environment' : 'unset',
  });
}
