import { useEffect, useState } from 'react';
import { CreditCard, ExternalLink, ShieldCheck } from 'lucide-react';
import { useAppStore } from '../../stores/useAppStore';
import { SubscriptionPlan } from '../../types';
import { daysUntil, formatARS, formatDate, SUBSCRIPTION_STATUS_LABELS } from '../../utils/format';

export function SubscriptionView() {
  const tenant = useAppStore((s) => s.tenant);
  const plans = useAppStore((s) => s.plans);
  const userEmail = useAppStore((s) => s.userEmail);
  const notify = useAppStore((s) => s.notify);

  const [mpConfigured, setMpConfigured] = useState<boolean | null>(null);
  const [apiUnreachable, setApiUnreachable] = useState(false);
  const [payingPlanId, setPayingPlanId] = useState<string | null>(null);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/integrations/status')
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d) => {
        setApiUnreachable(false);
        setMpConfigured(Boolean(d.mercadoPagoConfigured));
      })
      .catch(() => {
        setApiUnreachable(true);
        setMpConfigured(false);
      });
  }, []);

  if (!tenant) return null;
  const st = SUBSCRIPTION_STATUS_LABELS[tenant.subscriptionStatus] || SUBSCRIPTION_STATUS_LABELS.trial;
  const days = daysUntil(tenant.subscriptionExpiresAt);

  const handlePayWithMercadoPago = async (plan: SubscriptionPlan) => {
    setPayingPlanId(plan.id);
    setCheckoutUrl(null);
    const finalPrice = Math.round(plan.priceArs * (1 - (tenant.discountPercent || 0) / 100));
    try {
      const res = await fetch('/api/payments/create-preference', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: tenant.id,
          tenantName: tenant.name,
          planId: plan.id,
          planTitle: plan.name,
          amountArs: finalPrice,
          billingCycle: plan.billingCycle,
          payerEmail: userEmail || tenant.email,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Mercado Pago aún no está configurado en el servidor.', 'warning');
        return;
      }
      if (data.initPoint) {
        setCheckoutUrl(data.initPoint);
        notify('Enlace seguro de Mercado Pago generado. Completá el pago para activar tu suscripción.', 'success');
      }
    } catch {
      notify('No se pudo conectar con el servidor de pagos.', 'error');
    } finally {
      setPayingPlanId(null);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="font-display text-2xl font-bold flex items-center gap-2">
          <CreditCard className="w-6 h-6 text-blue-700 dark:text-blue-400" />
          Suscripción y facturación
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Los pagos se verifican directamente en nuestro servidor con Mercado Pago. Nunca se activa una cuenta solo por parámetros de URL.
        </p>
      </div>

      <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs text-slate-500">Estado actual de {tenant.name}</div>
          <div className={`font-display text-2xl font-bold ${st.className}`}>{st.label}</div>
          <div className="text-sm text-slate-600 dark:text-slate-400 tabular-nums">
            Plan: <strong className="capitalize">{tenant.planId}</strong> · Vencimiento: <strong>{formatDate(tenant.subscriptionExpiresAt)}</strong> ({days} días restantes)
          </div>
          {(tenant.discountPercent || 0) > 0 && (
            <div className="text-xs text-emerald-600 font-medium">Descuento asignado: {tenant.discountPercent}%</div>
          )}
        </div>
        <div className="text-xs text-slate-500 flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          Tus datos siempre se conservan aunque venza el plan.
        </div>
      </div>

      {mpConfigured === false && (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-sm text-amber-800 dark:text-amber-300">
          {apiUnreachable ? (
            <>
              No se pudo conectar con la ruta <span className="font-mono font-semibold">/api/integrations/status</span>. Subí los nuevos endpoints serverless (<span className="font-mono">api/</span> y <span className="font-mono">vercel.json</span>) a GitHub y hacé <strong>Redeploy</strong> en Vercel.
            </>
          ) : (
            <>
              El cobro automático por Mercado Pago está listo en el backend. Para habilitar los botones en producción, configurá las variables de entorno privadas <span className="font-mono font-semibold">MP_ACCESS_TOKEN</span> y <span className="font-mono font-semibold">MP_WEBHOOK_SECRET</span> en Vercel y hacé <strong>Redeploy</strong>.
            </>
          )}
        </div>
      )}

      {checkoutUrl && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-emerald-800 dark:text-emerald-200 font-medium">
            Preferencia de pago creada con éxito.
          </span>
          <a
            href={checkoutUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 text-white text-sm font-semibold"
          >
            Pagar en Mercado Pago
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {plans.filter((p) => p.active).map((p) => {
          const finalPrice = Math.round(p.priceArs * (1 - (tenant.discountPercent || 0) / 100));
          return (
            <div key={p.id} className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-xl font-bold">{p.name}</h3>
                  {p.promoLabel && <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">{p.promoLabel}</span>}
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-400">{p.description}</p>
                <div className="font-display text-3xl font-bold tabular-nums pt-2">
                  {formatARS(finalPrice)} <span className="text-sm font-normal text-slate-500">ARS / {p.billingCycle === 'annual' ? '12 meses' : 'mes'}</span>
                </div>
                <div className="text-xs text-slate-500 tabular-nums">
                  Hasta {p.maxBranches} sucursales · {p.maxRegisters} cajas · {p.maxEmployees} empleados
                </div>
              </div>
              <button
                onClick={() => handlePayWithMercadoPago(p)}
                disabled={payingPlanId === p.id}
                className="w-full h-11 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
              >
                {payingPlanId === p.id ? 'Generando enlace...' : `Abonar ${p.name} con Mercado Pago`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
