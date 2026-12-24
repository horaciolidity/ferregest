import type { IncomingMessage, ServerResponse } from 'http';

type Req = IncomingMessage & { method?: string };
type Res = ServerResponse & {
  status: (code: number) => Res;
  json: (data: unknown) => void;
};

export default function handler(req: Req, res: Res) {
  if (req.method && req.method !== 'GET') {
    res.status(405).json({ error: 'Método no permitido.' });
    return;
  }

  res.status(200).json({
    mercadoPagoConfigured: Boolean(process.env.MP_ACCESS_TOKEN),
    webhookSecretConfigured: Boolean(process.env.MP_WEBHOOK_SECRET),
    mercadoPagoPublicKeyConfigured: Boolean(process.env.MP_PUBLIC_KEY),
    registerPinEnvConfigured: Boolean(process.env.REGISTER_ADMIN_PIN),
    supabaseEnvConfigured: Boolean(
      process.env.VITE_SUPABASE_URL && process.env.VITE_SUPABASE_ANON_KEY
    ),
    arcaEnvironment: process.env.ARCA_ENVIRONMENT || 'homologation',
    arcaConfigured: Boolean(process.env.ARCA_CERT_PATH && process.env.ARCA_KEY_PATH),
  });
}
