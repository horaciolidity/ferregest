import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Shield,
  X,
} from 'lucide-react';
import {
  fetchAllTenants,
  fetchPlatformAuditLogs,
  fetchSubscriptionPayments,
  recordManualSubscriptionPayment,
  savePlan,
  superAdminUpdateTenant,
} from '../../services/firestoreService';
import { seedDefaultPlans } from '../../services/seedService';
import { useAppStore } from '../../stores/useAppStore';
import {
  PlatformAuditLog,
  SubscriptionPayment,
  SubscriptionPlan,
  SubscriptionStatus,
  Tenant,
} from '../../types';
import {
  addDaysIso,
  daysUntil,
  formatARS,
  formatDate,
  formatDateTime,
  SUBSCRIPTION_STATUS_LABELS,
} from '../../utils/format';

export function SuperadminView() {
  const userEmail = useAppStore((s) => s.userEmail) || 'superadmin';
  const plans = useAppStore((s) => s.plans);
  const setPlans = useAppStore((s) => s.setPlans);
  const notify = useAppStore((s) => s.notify);
  const theme = useAppStore((s) => s.theme);

  const [tab, setTab] = useState<'tenants' | 'plans' | 'payments' | 'audit'>('tenants');
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [payments, setPayments] = useState<SubscriptionPayment[]>([]);
  const [logs, setLogs] = useState<PlatformAuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SubscriptionStatus | 'expiring'>('all');
  const [selectedTenant, setSelectedTenant] = useState<Tenant | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [daysDelta, setDaysDelta] = useState(30);
  const [discountInput, setDiscountInput] = useState(0);
  const [bonusMonthsInput, setBonusMonthsInput] = useState(0);
  const [newExpireDate, setNewExpireDate] = useState('');
  const [limitsDraft, setLimitsDraft] = useState({ branches: 2, registers: 3, employees: 10 });
  const [planDraft, setPlanDraft] = useState<SubscriptionPlan | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [t, p, l] = await Promise.all([
        fetchAllTenants(150),
        fetchSubscriptionPayments(100),
        fetchPlatformAuditLogs(100),
      ]);
      setTenants(t);
      setPayments(p);
      setLogs(l);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error cargando datos de plataforma.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const stats = useMemo(() => {
    const active = tenants.filter((t) => t.subscriptionStatus === 'active').length;
    const trial = tenants.filter((t) => t.subscriptionStatus === 'trial').length;
    const expired = tenants.filter((t) => t.subscriptionStatus === 'expired').length;
    const cancelled = tenants.filter((t) => t.subscriptionStatus === 'cancelled' || t.subscriptionStatus === 'suspended').length;
    const standardCount = tenants.filter((t) => t.planId === 'standard').length;
    const annualCount = tenants.filter((t) => t.planId === 'annual').length;
    const expiringSoon = tenants.filter((t) => {
      const d = daysUntil(t.subscriptionExpiresAt);
      return d >= 0 && d <= 7 && (t.subscriptionStatus === 'active' || t.subscriptionStatus === 'trial');
    }).length;
    const approvedIncome = payments
      .filter((p) => p.status === 'approved')
      .reduce((acc, p) => acc + p.amountArs, 0);
    const pendingPayments = payments.filter((p) => p.status === 'pending').length;
    const monthlyProjected = tenants
      .filter((t) => t.subscriptionStatus === 'active')
      .reduce((acc, t) => {
        const plan = plans.find((p) => p.id === t.planId);
        if (!plan) return acc;
        const discounted = plan.priceArs * (1 - (t.discountPercent || 0) / 100);
        return acc + (plan.billingCycle === 'annual' ? discounted / 12 : discounted);
      }, 0);

    return {
      total: tenants.length,
      active,
      trial,
      expired,
      cancelled,
      standardCount,
      annualCount,
      expiringSoon,
      approvedIncome,
      pendingPayments,
      monthlyProjected,
    };
  }, [tenants, payments, plans]);

  const chartData = useMemo(() => {
    return [
      { name: 'Activos', cantidad: stats.active },
      { name: 'Prueba', cantidad: stats.trial },
      { name: 'Vencidos', cantidad: stats.expired },
      { name: 'Cancel./Susp.', cantidad: stats.cancelled },
      { name: 'Standard', cantidad: stats.standardCount },
      { name: 'Anuales', cantidad: stats.annualCount },
    ];
  }, [stats]);

  const filteredTenants = useMemo(() => {
    return tenants.filter((t) => {
      const matchesSearch =
        !search.trim() ||
        t.name.toLowerCase().includes(search.toLowerCase()) ||
        (t.email || '').toLowerCase().includes(search.toLowerCase()) ||
        (t.ownerEmail || '').toLowerCase().includes(search.toLowerCase()) ||
        (t.cuit || '').includes(search);
      if (!matchesSearch) return false;
      if (statusFilter === 'all') return true;
      if (statusFilter === 'expiring') {
        const d = daysUntil(t.subscriptionExpiresAt);
        return d >= 0 && d <= 7;
      }
      return t.subscriptionStatus === statusFilter;
    });
  }, [tenants, search, statusFilter]);

  const openTenantSheet = (t: Tenant) => {
    setSelectedTenant(t);
    setActionReason('');
    setDiscountInput(t.discountPercent || 0);
    setBonusMonthsInput(t.bonusMonths || 0);
    setNewExpireDate(t.subscriptionExpiresAt ? t.subscriptionExpiresAt.slice(0, 10) : '');
    setLimitsDraft({
      branches: t.maxBranches || 2,
      registers: t.maxRegisters || 3,
      employees: t.maxEmployees || 10,
    });
  };

  const runTenantAction = async (action: string, patch: Partial<Tenant>, nextState?: string) => {
    if (!selectedTenant) return;
    if (!actionReason.trim()) {
      notify('Ingresá el motivo de la modificación para dejar registro de auditoría.', 'warning');
      return;
    }
    try {
      await superAdminUpdateTenant({
        tenantId: selectedTenant.id,
        tenantName: selectedTenant.name,
        adminEmail: userEmail,
        action,
        reason: actionReason.trim(),
        patch,
        previousState: selectedTenant.subscriptionStatus,
        nextState: nextState || selectedTenant.subscriptionStatus,
      });
      notify(`Acción "${action}" registrada correctamente.`, 'success');
      setSelectedTenant(null);
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error aplicando cambio.', 'error');
    }
  };

  const handleRecordPayment = async (t: Tenant) => {
    const plan = plans.find((p) => p.id === t.planId) || plans[0];
    if (!plan) return;
    const discounted = Math.round(plan.priceArs * (1 - (t.discountPercent || 0) / 100));
    const days = plan.billingCycle === 'annual' ? 365 : 30;
    try {
      await recordManualSubscriptionPayment(
        {
          tenantId: t.id,
          tenantName: t.name,
          planId: plan.id,
          billingCycle: plan.billingCycle,
          amountArs: discounted,
          status: 'approved',
          method: 'Transferencia / Verificado manual',
          notes: actionReason || 'Acreditación manual desde Superadmin',
        },
        userEmail,
        addDaysIso(t.subscriptionExpiresAt, days)
      );
      notify('Pago acreditado y suscripción activada.', 'success');
      setSelectedTenant(null);
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error registrando pago.', 'error');
    }
  };

  const handleSavePlan = async () => {
    if (!planDraft) return;
    try {
      await savePlan(planDraft);
      const updated = plans.map((p) => (p.id === planDraft.id ? planDraft : p));
      setPlans(updated);
      setPlanDraft(null);
      notify('Plan actualizado en la base de datos.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error guardando plan.', 'error');
    }
  };

  const handleBootstrapPlans = async () => {
    try {
      await seedDefaultPlans();
      notify('Planes iniciales guardados en Firestore.', 'success');
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error inicializando planes.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Shield className="w-6 h-6 text-blue-700 dark:text-blue-400" />
            Panel Superadmin
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Control global de comercios, planes, suscripciones, pagos y auditoría.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleBootstrapPlans}
            className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sincronizar planes base
          </button>
          <button
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-blue-700 text-white text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-3">
        {[
          { label: 'Total comercios', val: stats.total },
          { label: 'Activos', val: stats.active },
          { label: 'Prueba gratuita', val: stats.trial },
          { label: 'Vencidos', val: stats.expired },
          { label: 'Próximos venc. (7d)', val: stats.expiringSoon },
          { label: 'MRR estimado', val: formatARS(stats.monthlyProjected) },
        ].map((k) => (
          <div key={k.label} className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">{k.label}</div>
            <div className="mt-1 font-display text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {k.val}
            </div>
          </div>
        ))}
      </div>

      {/* Distribution Chart */}
      <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Distribución de comercios y planes
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Standard: {stats.standardCount} · Anuales: {stats.annualCount} · Ingresos aprobados: {formatARS(stats.approvedIncome)} · Pendientes: {stats.pendingPayments}
          </span>
        </div>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="#94a3b8" />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} stroke="#94a3b8" />
              <Tooltip
                cursor={{ fill: theme === 'dark' ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.06)' }}
                contentStyle={{
                  backgroundColor: theme === 'dark' ? '#0f172a' : '#ffffff',
                  borderColor: theme === 'dark' ? '#334155' : '#e2e8f0',
                  borderRadius: '0.5rem',
                  color: theme === 'dark' ? '#f8fafc' : '#0f172a',
                  fontSize: '12px',
                }}
                labelStyle={{ color: theme === 'dark' ? '#e2e8f0' : '#0f172a', fontWeight: 600 }}
                itemStyle={{ color: theme === 'dark' ? '#60a5fa' : '#1d4ed8' }}
              />
              <Bar dataKey="cantidad" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 rounded-lg w-fit overflow-x-auto max-w-full">
        {(
          [
            ['tenants', `Comercios (${tenants.length})`],
            ['plans', 'Planes y precios'],
            ['payments', `Pagos (${payments.length})`],
            ['audit', `Auditoría (${logs.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-3.5 py-2 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              tab === id
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'tenants' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nombre, email o CUIT..."
                className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            >
              <option value="all">Todos los estados</option>
              <option value="active">Activos</option>
              <option value="trial">Prueba gratuita</option>
              <option value="expiring">Vencen en 7 días</option>
              <option value="expired">Vencidos</option>
              <option value="cancelled">Cancelados</option>
              <option value="suspended">Suspendidos</option>
            </select>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-3 px-4 font-medium">Comercio</th>
                  <th className="py-3 px-4 font-medium">Plan</th>
                  <th className="py-3 px-4 font-medium">Estado</th>
                  <th className="py-3 px-4 font-medium">Vencimiento</th>
                  <th className="py-3 px-4 font-medium text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredTenants.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      No hay comercios que coincidan con la búsqueda.
                    </td>
                  </tr>
                ) : (
                  filteredTenants.map((t) => {
                    const st = SUBSCRIPTION_STATUS_LABELS[t.subscriptionStatus] || SUBSCRIPTION_STATUS_LABELS.trial;
                    return (
                      <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900 dark:text-white">{t.name}</div>
                          <div className="text-xs text-slate-500">
                            {t.email || t.ownerEmail} {t.cuit ? `· CUIT ${t.cuit}` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-4 capitalize text-slate-700 dark:text-slate-300">
                          {t.planId}
                          {(t.discountPercent || 0) > 0 && (
                            <span className="ml-1 text-xs text-emerald-600 tabular-nums">-{t.discountPercent}%</span>
                          )}
                        </td>
                        <td className={`py-3 px-4 font-medium text-xs ${st.className}`}>{st.label}</td>
                        <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                          {formatDate(t.subscriptionExpiresAt)} ({daysUntil(t.subscriptionExpiresAt)}d)
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => openTenantSheet(t)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Settings2 className="w-3.5 h-3.5" />
                            Administrar
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'plans' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {plans.map((p) => (
            <div key={p.id} className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-bold">{p.name}</h3>
                  <p className="text-xs text-slate-500">{p.billingCycle === 'annual' ? 'Facturación anual' : 'Facturación mensual'} · {p.active ? 'Activo' : 'Inactivo'}</p>
                </div>
                <span className="font-mono text-lg font-bold tabular-nums">{formatARS(p.priceArs)}</span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400">{p.description}</p>
              <div className="text-xs text-slate-500 tabular-nums">
                Prueba: {p.trialDays}d · Bonificados: {p.bonusMonths} meses · Límites: {p.maxBranches} suc. / {p.maxRegisters} cajas / {p.maxEmployees} empl.
              </div>
              <button
                onClick={() => setPlanDraft({ ...p })}
                className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-700 text-white text-xs font-medium cursor-pointer"
              >
                Editar plan y precio
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'payments' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4">Fecha</th>
                <th className="py-3 px-4">Comercio</th>
                <th className="py-3 px-4">Plan</th>
                <th className="py-3 px-4">Medio</th>
                <th className="py-3 px-4">Estado</th>
                <th className="py-3 px-4 text-right">Monto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {payments.length === 0 ? (
                <tr><td colSpan={6} className="py-8 text-center text-slate-500">Sin pagos registrados aún.</td></tr>
              ) : payments.map((p) => (
                <tr key={p.id}>
                  <td className="py-3 px-4 font-mono text-xs tabular-nums">{formatDateTime(p.createdAt)}</td>
                  <td className="py-3 px-4 font-medium">{p.tenantName}</td>
                  <td className="py-3 px-4 capitalize">{p.planId}</td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">{p.method}</td>
                  <td className="py-3 px-4 text-xs font-medium capitalize">{p.status}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{formatARS(p.amountArs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4">Fecha</th>
                <th className="py-3 px-4">Comercio</th>
                <th className="py-3 px-4">Acción</th>
                <th className="py-3 px-4">Motivo</th>
                <th className="py-3 px-4">Responsable</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.length === 0 ? (
                <tr><td colSpan={5} className="py-8 text-center text-slate-500">Sin modificaciones manuales registradas.</td></tr>
              ) : logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-3 px-4 font-mono text-xs tabular-nums">{formatDateTime(l.createdAt)}</td>
                  <td className="py-3 px-4 font-medium">{l.tenantName}</td>
                  <td className="py-3 px-4">{l.action}</td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">{l.reason}</td>
                  <td className="py-3 px-4 text-xs">{l.adminEmail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tenant Administrative Sheet Modal */}
      {selectedTenant && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold">{selectedTenant.name}</h2>
                <p className="text-xs text-slate-500">
                  {selectedTenant.email || selectedTenant.ownerEmail} · Estado actual: {selectedTenant.subscriptionStatus} · Vence: {formatDate(selectedTenant.subscriptionExpiresAt)}
                </p>
              </div>
              <button onClick={() => setSelectedTenant(null)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Motivo obligatorio (queda guardado en auditoría)
              </label>
              <input
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="Ej: Bonificación por lanzamiento / Pago acreditado / Suspensión por falta de pago"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button onClick={() => runTenantAction('Activar suscripción', { subscriptionStatus: 'active' }, 'active')} className="py-2 px-3 rounded-lg bg-emerald-600 text-white text-xs font-medium cursor-pointer">Activar</button>
              <button onClick={() => runTenantAction('Desactivar suscripción', { subscriptionStatus: 'expired' }, 'expired')} className="py-2 px-3 rounded-lg bg-amber-600 text-white text-xs font-medium cursor-pointer">Marcar vencida</button>
              <button onClick={() => runTenantAction('Suspender comercio', { subscriptionStatus: 'suspended' }, 'suspended')} className="py-2 px-3 rounded-lg bg-red-600 text-white text-xs font-medium cursor-pointer">Suspender</button>
              <button onClick={() => runTenantAction('Cancelar suscripción (datos conservados)', { subscriptionStatus: 'cancelled' }, 'cancelled')} className="py-2 px-3 rounded-lg bg-slate-700 text-white text-xs font-medium cursor-pointer">Cancelar</button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Sumar o quitar días</label>
                <div className="flex gap-2">
                  <input type="number" value={daysDelta} onChange={(e) => setDaysDelta(Number(e.target.value))} className="w-24 h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm tabular-nums" />
                  <button onClick={() => runTenantAction(`Agregar ${daysDelta} días`, { subscriptionExpiresAt: addDaysIso(selectedTenant.subscriptionExpiresAt, daysDelta), subscriptionStatus: 'active' })} className="px-3 h-9 rounded-lg bg-blue-700 text-white text-xs font-medium cursor-pointer">Aplicar</button>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Modificar fecha exacta</label>
                <div className="flex gap-2">
                  <input type="date" value={newExpireDate} onChange={(e) => setNewExpireDate(e.target.value)} className="flex-1 h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
                  <button onClick={() => newExpireDate && runTenantAction('Cambiar fecha vencimiento', { subscriptionExpiresAt: new Date(newExpireDate).toISOString() })} className="px-3 h-9 rounded-lg bg-slate-800 text-white text-xs font-medium cursor-pointer">Guardar</button>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Descuento (%) y meses gratis</label>
                <div className="flex gap-2">
                  <input type="number" min={0} max={100} value={discountInput} onChange={(e) => setDiscountInput(Number(e.target.value))} className="w-20 h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm tabular-nums" placeholder="%" />
                  <input type="number" min={0} max={24} value={bonusMonthsInput} onChange={(e) => setBonusMonthsInput(Number(e.target.value))} className="w-20 h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm tabular-nums" placeholder="Meses" />
                  <button onClick={() => runTenantAction('Aplicar descuento/bonificación', { discountPercent: discountInput, bonusMonths: bonusMonthsInput })} className="px-3 h-9 rounded-lg bg-slate-800 text-white text-xs font-medium cursor-pointer">Guardar</button>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Cambiar plan</label>
                <div className="flex gap-2">
                  {plans.map((p) => (
                    <button key={p.id} onClick={() => runTenantAction(`Cambiar a ${p.name}`, { planId: p.id, billingCycle: p.billingCycle })} className={`px-3 h-9 rounded-lg border text-xs font-medium cursor-pointer ${selectedTenant.planId === p.id ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40' : 'border-slate-300 dark:border-slate-700'}`}>
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-xs font-medium text-slate-600 dark:text-slate-400">Límites personalizados del plan</div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] text-slate-500">Sucursales</label>
                  <input type="number" value={limitsDraft.branches} onChange={(e) => setLimitsDraft({ ...limitsDraft, branches: Number(e.target.value) })} className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm tabular-nums" />
                </div>
                <div>
                  <label className="text-[11px] text-slate-500">Cajas</label>
                  <input type="number" value={limitsDraft.registers} onChange={(e) => setLimitsDraft({ ...limitsDraft, registers: Number(e.target.value) })} className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm tabular-nums" />
                </div>
                <div>
                  <label className="text-[11px] text-slate-500">Empleados</label>
                  <input type="number" value={limitsDraft.employees} onChange={(e) => setLimitsDraft({ ...limitsDraft, employees: Number(e.target.value) })} className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm tabular-nums" />
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  onClick={() => runTenantAction('Actualizar límites del plan', { maxBranches: limitsDraft.branches, maxRegisters: limitsDraft.registers, maxEmployees: limitsDraft.employees })}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                >
                  Guardar límites
                </button>
                <button
                  onClick={() => handleRecordPayment(selectedTenant)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-medium cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Acreditar pago y renovar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Plan Editor Modal */}
      {planDraft && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Editar {planDraft.name}</h3>
              <button onClick={() => setPlanDraft(null)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-3 text-sm">
              <div>
                <label className="text-xs text-slate-500">Precio (ARS)</label>
                <input type="number" value={planDraft.priceArs} onChange={(e) => setPlanDraft({ ...planDraft, priceArs: Number(e.target.value) })} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent tabular-nums" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-500">Meses bonificados</label>
                  <input type="number" value={planDraft.bonusMonths} onChange={(e) => setPlanDraft({ ...planDraft, bonusMonths: Number(e.target.value) })} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent tabular-nums" />
                </div>
                <div>
                  <label className="text-xs text-slate-500">Días de prueba</label>
                  <input type="number" value={planDraft.trialDays} onChange={(e) => setPlanDraft({ ...planDraft, trialDays: Number(e.target.value) })} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent tabular-nums" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-xs text-slate-500">Sucursales</label>
                  <input type="number" value={planDraft.maxBranches} onChange={(e) => setPlanDraft({ ...planDraft, maxBranches: Number(e.target.value) })} className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent tabular-nums" />
                </div>
                <div>
                  <label className="text-xs text-slate-500">Cajas</label>
                  <input type="number" value={planDraft.maxRegisters} onChange={(e) => setPlanDraft({ ...planDraft, maxRegisters: Number(e.target.value) })} className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent tabular-nums" />
                </div>
                <div>
                  <label className="text-xs text-slate-500">Empleados</label>
                  <input type="number" value={planDraft.maxEmployees} onChange={(e) => setPlanDraft({ ...planDraft, maxEmployees: Number(e.target.value) })} className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent tabular-nums" />
                </div>
              </div>
              <div>
                <label className="text-xs text-slate-500">Texto promoción</label>
                <input value={planDraft.promoLabel || ''} onChange={(e) => setPlanDraft({ ...planDraft, promoLabel: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
              </div>
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={planDraft.active} onChange={(e) => setPlanDraft({ ...planDraft, active: e.target.checked })} />
                Plan activo visible en la página comercial
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setPlanDraft(null)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer">Cancelar</button>
              <button onClick={handleSavePlan} className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-medium cursor-pointer">
                <Plus className="w-3.5 h-3.5" />
                Guardar cambios
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
