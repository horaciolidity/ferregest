import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Lock,
  LockOpen,
  Package,
  Plus,
  ShoppingCart,
  Sparkles,
  Truck,
  UserPlus,
  Warehouse,
} from 'lucide-react';
import {
  fetchCashRegisters,
  fetchCustomers,
  fetchProducts,
  fetchPurchases,
  fetchSales,
} from '../../services/firestoreService';
import { seedInitialHardwareCatalog } from '../../services/seedService';
import { useAppStore } from '../../stores/useAppStore';
import { CashRegister, Customer, Product, Purchase, Sale } from '../../types';
import { daysUntil, formatARS, formatDate, formatQty, SUBSCRIPTION_STATUS_LABELS } from '../../utils/format';

export function DashboardView() {
  const tenant = useAppStore((s) => s.tenant);
  const setActiveView = useAppStore((s) => s.setActiveView);
  const notify = useAppStore((s) => s.notify);

  const [sales, setSales] = useState<Sale[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [registers, setRegisters] = useState<CashRegister[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const load = async () => {
    if (!tenant) return;
    setLoading(true);
    try {
      const [s, p, c, pur, r] = await Promise.all([
        fetchSales(tenant.id, 100),
        fetchProducts(tenant.id, 200),
        fetchCustomers(tenant.id, 100),
        fetchPurchases(tenant.id),
        fetchCashRegisters(tenant.id),
      ]);
      setSales(s);
      setProducts(p);
      setCustomers(c);
      setPurchases(pur);
      setRegisters(r);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error cargando resumen.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [tenant?.id]);

  const metrics = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const monthStr = new Date().toISOString().slice(0, 7);
    const validSales = sales.filter((s) => s.status === 'completed');
    const todaySales = validSales.filter((s) => s.createdAt.startsWith(todayStr));
    const monthSales = validSales.filter((s) => s.createdAt.startsWith(monthStr));

    const salesTodayTotal = todaySales.reduce((acc, s) => acc + s.total, 0);
    const salesMonthTotal = monthSales.reduce((acc, s) => acc + s.total, 0);
    const profitMonth = monthSales.reduce((acc, s) => acc + (s.estimatedProfit || 0), 0);

    let cashTotal = 0;
    let otherTotal = 0;
    for (const s of monthSales) {
      for (const p of s.payments) {
        if (p.method === 'Efectivo') cashTotal += p.amount;
        else otherTotal += p.amount;
      }
    }

    const lowStock = products.filter((p) => p.itemType === 'product' && p.stock > 0 && p.stock <= p.minStock);
    const outOfStock = products.filter((p) => p.itemType === 'product' && p.stock <= 0);
    const pendingDebt = customers.reduce((acc, c) => acc + (c.currentDebt || 0), 0);
    const purchasesTotal = purchases.reduce((acc, p) => acc + p.total, 0);

    const soldMap = new Map<string, { name: string; qty: number; total: number; loc?: string }>();
    for (const s of validSales) {
      for (const i of s.items) {
        const cur = soldMap.get(i.productId) || { name: i.name, qty: 0, total: 0, loc: i.primaryLocationCode };
        cur.qty += i.quantity;
        cur.total += i.subtotal;
        soldMap.set(i.productId, cur);
      }
    }
    const topProducts = [...soldMap.values()].sort((a, b) => b.qty - a.qty).slice(0, 5);

    return {
      salesTodayTotal,
      salesMonthTotal,
      profitMonth,
      salesCountToday: todaySales.length,
      cashTotal,
      otherTotal,
      lowStock,
      outOfStock,
      pendingDebt,
      purchasesTotal,
      topProducts,
    };
  }, [sales, products, customers, purchases]);

  const handleLoadSampleCatalog = async () => {
    if (!tenant) return;
    setSeeding(true);
    try {
      await seedInitialHardwareCatalog(tenant.id);
      notify('Catálogo de ejemplo de ferretería cargado con ubicaciones C1, A-01, B-15 y ESTANTE-4.', 'success');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error cargando catálogo inicial.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  if (!tenant) return null;

  const subMeta = SUBSCRIPTION_STATUS_LABELS[tenant.subscriptionStatus] || SUBSCRIPTION_STATUS_LABELS.trial;
  const subDays = daysUntil(tenant.subscriptionExpiresAt);

  const quickActions = [
    { label: 'Nueva venta', icon: ShoppingCart, view: 'pos' as const, primary: true },
    { label: 'Agregar producto', icon: Plus, view: 'products' as const },
    { label: 'Consultar stock', icon: Warehouse, view: 'inventory' as const },
    { label: 'Abrir caja', icon: LockOpen, view: 'registers' as const },
    { label: 'Cerrar caja', icon: Lock, view: 'registers' as const },
    { label: 'Agregar cliente', icon: UserPlus, view: 'customers' as const },
    { label: 'Registrar compra', icon: Truck, view: 'suppliers' as const },
    { label: 'Ver informes', icon: BarChart3, view: 'reports' as const },
  ];

  return (
    <div className="space-y-6">
      {/* Header + Subscription status */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            {tenant.name}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            <span className={`font-medium ${subMeta.className}`}>{subMeta.label}</span>
            <span className="mx-2 text-slate-300 dark:text-slate-700">·</span>
            <span className="tabular-nums">Vence {formatDate(tenant.subscriptionExpiresAt)} ({subDays} días)</span>
          </p>
        </div>
        {(tenant.subscriptionStatus === 'expired' || subDays <= 5) && (
          <button
            onClick={() => setActiveView('subscription')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium cursor-pointer self-start"
          >
            Renovar suscripción
            <ArrowUpRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Onboarding hint if catalog is empty */}
      {!loading && products.length === 0 && (
        <div className="p-5 rounded-2xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Empezá rápido con tu ferretería
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Todavía no cargaste productos. Podés crear los tuyos, seguir el tutorial de 10 pasos o cargar un catálogo base de ejemplo editable.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              onClick={() => setActiveView('tutorial')}
              className="px-4 py-2.5 rounded-lg border border-blue-300 dark:border-blue-800 text-blue-800 dark:text-blue-200 text-sm font-medium cursor-pointer"
            >
              Ver tutorial
            </button>
            <button
              onClick={handleLoadSampleCatalog}
              disabled={seeding}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4" />
              {seeding ? 'Cargando...' : 'Cargar catálogo ejemplo'}
            </button>
          </div>
        </div>
      )}

      {/* 8 Quick Access Large Buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {quickActions.map((act) => {
          const Icon = act.icon;
          return (
            <button
              key={act.label}
              onClick={() => setActiveView(act.view)}
              className={`min-h-[76px] p-4 rounded-xl flex flex-col items-start justify-between gap-2 text-left transition-colors cursor-pointer ${
                act.primary
                  ? 'bg-blue-700 hover:bg-blue-800 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-900 dark:text-white'
              }`}
            >
              <Icon className={`w-5 h-5 ${act.primary ? 'text-white' : 'text-blue-700 dark:text-blue-400'}`} />
              <span className="text-sm font-semibold leading-tight">{act.label}</span>
            </button>
          );
        })}
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Ventas del día', value: formatARS(metrics.salesTodayTotal), sub: `${metrics.salesCountToday} operaciones hoy` },
          { label: 'Ventas del mes', value: formatARS(metrics.salesMonthTotal), sub: 'Acumulado mes actual' },
          { label: 'Ganancia estimada', value: formatARS(metrics.profitMonth), sub: 'Según costos cargados' },
          { label: 'Cuentas por cobrar', value: formatARS(metrics.pendingDebt), sub: `${customers.length} clientes registrados` },
        ].map((k) => (
          <div key={k.label} className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
            <div className="text-xs text-slate-500 dark:text-slate-400">{k.label}</div>
            <div className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {loading ? '...' : k.value}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Secondary Row: Payment Breakdown & Registers */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
          <h2 className="font-display text-base font-semibold">Medios de pago (mes)</h2>
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-600 dark:text-slate-400">Efectivo</span>
              <span className="font-mono font-semibold tabular-nums">{formatARS(metrics.cashTotal)}</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-600 dark:text-slate-400">Otros medios</span>
              <span className="font-mono font-semibold tabular-nums">{formatARS(metrics.otherTotal)}</span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span className="text-slate-600 dark:text-slate-400">Compras a proveedores</span>
              <span className="font-mono font-semibold tabular-nums">{formatARS(metrics.purchasesTotal)}</span>
            </div>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold">Estado de cajas</h2>
            <button onClick={() => setActiveView('registers')} className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer">
              Gestionar
            </button>
          </div>
          <div className="space-y-2 text-sm">
            {registers.length === 0 ? (
              <p className="text-slate-500 text-xs">Sin cajas configuradas.</p>
            ) : (
              registers.map((r) => (
                <div key={r.id} className="flex items-center justify-between py-1.5 border-b last:border-0 border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="font-medium text-slate-900 dark:text-white">{r.name}</div>
                    <div className={`text-xs ${r.status === 'open' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'}`}>
                      {r.status === 'open' ? `Abierta · ${r.assignedEmployeeName || 'Caja'}` : 'Cerrada'}
                    </div>
                  </div>
                  <span className="font-mono font-semibold tabular-nums">{formatARS(r.currentBalance || 0)}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold">Alertas de stock</h2>
            <button onClick={() => setActiveView('inventory')} className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer">
              Ver todo
            </button>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span className="flex items-center gap-1.5 text-red-700 dark:text-red-400">
                <AlertTriangle className="w-4 h-4" />
                Productos agotados
              </span>
              <span className="font-mono font-bold tabular-nums">{metrics.outOfStock.length}</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                <Package className="w-4 h-4" />
                Stock mínimo
              </span>
              <span className="font-mono font-bold tabular-nums">{metrics.lowStock.length}</span>
            </div>
            {[...metrics.outOfStock, ...metrics.lowStock].slice(0, 2).map((p) => (
              <div key={p.id} className="text-xs text-slate-600 dark:text-slate-400 flex items-center justify-between gap-2">
                <span className="truncate">{p.name}</span>
                <span className="font-mono shrink-0 tabular-nums">
                  {formatQty(p.stock)} {p.unit}
                  {p.primaryLocationCode ? ` · ${p.primaryLocationCode}` : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top Selling Products */}
      <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <h2 className="font-display text-base font-semibold mb-3">Productos más vendidos</h2>
        {metrics.topProducts.length === 0 ? (
          <p className="text-sm text-slate-500">Registrá tu primera venta en el POS para visualizar el ranking de productos.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            {metrics.topProducts.map((tp, idx) => (
              <div key={idx} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-medium text-slate-900 dark:text-white truncate">{tp.name}</div>
                  {tp.loc && <div className="text-xs font-mono text-amber-700 dark:text-amber-400">Ubicación: {tp.loc}</div>}
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <div className="font-mono font-semibold">{formatARS(tp.total)}</div>
                  <div className="text-xs text-slate-500">{formatQty(tp.qty)} vendidos</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
