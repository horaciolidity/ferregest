import crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';

type Req = IncomingMessage & {
  method?: string;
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

export default function handler(req: Req, res: Res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Método no permitido.' });
    return;
  }

  const body = parseBody(req.body);
  const tenantId = String(body.tenantId || '').trim();
  const pin = String(body.pin || '').trim();

  if (!tenantId || !/^[a-zA-Z0-9_-]{1,128}$/.test(tenantId)) {
    res.status(400).json({ error: 'Identificador de comercio inválido.' });
    return;
  }
  if (!pin) {
    res.status(400).json({ error: 'Ingresa la clave de administrador.' });
    return;
  }

  const envPin = process.env.REGISTER_ADMIN_PIN;
  if (!envPin) {
    res.status(428).json({
      authorized: false,
      needsSetup: true,
      error: 'Configurá REGISTER_ADMIN_PIN en las variables de entorno de Vercel para habilitar cajas.',
    });
    return;
  }

  if (!timingSafeMatch(pin, envPin)) {
    res.status(403).json({ authorized: false, error: 'Clave de administrador incorrecta.' });
    return;
  }

  res.status(200).json({ authorized: true });
}
