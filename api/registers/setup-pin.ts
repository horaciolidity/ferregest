import type { IncomingMessage, ServerResponse } from 'http';

type Req = IncomingMessage & {
  method?: string;
  body?: Record<string, unknown> | string;
};
type Res = ServerResponse & {
  status: (code: number) => Res;
  json: (data: unknown) => void;
};

export default function handler(req: Req, res: Res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Método no permitido.' });
    return;
  }

  if (process.env.REGISTER_ADMIN_PIN) {
    res.status(409).json({
      error: 'La clave maestra ya está configurada en REGISTER_ADMIN_PIN de Vercel.',
    });
    return;
  }

  res.status(400).json({
    error: 'En Vercel definí la variable REGISTER_ADMIN_PIN en Settings → Environment Variables y hacé Redeploy.',
  });
}
