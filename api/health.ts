import type { IncomingMessage, ServerResponse } from 'http';

type Req = IncomingMessage & { query?: Record<string, string | string[] | undefined>; body?: unknown };
type Res = ServerResponse & {
  status: (code: number) => Res;
  json: (data: unknown) => void;
};

export default function handler(_req: Req, res: Res) {
  res.status(200).json({ ok: true, service: 'ferregest-api', runtime: 'vercel' });
}
