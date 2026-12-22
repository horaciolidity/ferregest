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
import { BarChart3, Download, RotateCcw } from 'lucide-react';
import {
  cancelSaleWithCompensation,
  fetchProducts,
  fetchSales,
} from '../../services/firestoreService';
import { useAppStore } from '../../stores/useAppStore';
import { Product, Sale } from '../../types';
import { buildCsv, downloadFile, formatARS, formatDateTime } from '../../utils/format';

export function ReportsView() {
  const tenant = useAppStore((s) => s.tenant);
  const userProfile = useAppStore((s) => s.userProfile);
  const notify = useAppStore((s) => s.notify);
  const theme = useAppStore((s) => s.theme);

  const [sales, setSales] = useState<Sale[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const load = async () => {
    if (!tenant) return;
    const [s, p] = await Promise.all([fetchSales(tenant.id, 200), fetchProducts(tenant.id, 300)]);
    setSales(s);
    setProducts(p);
  };

  useEffect(() => {
    load();
  }, [tenant?.id]);

  const filteredSales = useMemo(() => {
    return sales.filter((s) => {
      const d = s.createdAt.slice(0, 10);
      if (dateFrom && d < dateFrom) return false;
      if (dateTo && d > dateTo) return false;
      return true;
    });
  }, [sales, dateFrom, dateTo]);

  const summary = useMemo(() => {
    const valid = filteredSales.filter((s) => s.status === 'completed');
    const revenue = valid.reduce((a, s) => a + s.total, 0);
    const profit = valid.reduce((a, s) => a + (s.estimatedProfit || 0), 0);
    const byPayment = new Map<string, number>();
    const byRegister = new Map<string, number>();
    for (const s of valid) {
      byRegister.set(s.registerName, (byRegister.get(s.registerName) || 0) + s.total);
      for (const p of s.payments) {
        byPayment.set(p.method, (byPayment.get(p.method) || 0) + p.amount);
      }
    }
    const paymentChart = [...byPayment.entries()].map(([name, total]) => ({ name, total }));
    const stockValuation = products.filter((p) => p.itemType === 'product').reduce((a, p) => a + p.stock * p.costPrice, 0);
    return { count: valid.length, revenue, profit, paymentChart, byRegister: [...byRegister.entries()], stockValuation };
  }, [filteredSales, products]);

  const handleCancelSale = async (sale: Sale) => {
    if (!tenant || !userProfile) return;
    try {
      await cancelSaleWithCompensation({
        tenantId: tenant.id,
        sale,
        reason: 'Anulación manual desde informes',
        userUid: userProfile.uid,
        userName: userProfile.displayName,
      });
      notify(`Venta ${sale.saleNumber} anulada. Stock restituido con movimiento compensatorio.`, 'info');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'No se pudo anular la venta.', 'error');
    }
  };

  const handleExport = () => {
    const csv = buildCsv(
      ['fecha', 'numero', 'caja', 'cliente', 'vendedor', 'estado', 'total', 'ganancia_estimada'],
      filteredSales.map((s) => [s.createdAt, s.saleNumber, s.registerName, s.customerName || '', s.sellerName, s.status, s.total, s.estimatedProfit])
    );
    downloadFile('reporte-ventas.csv', csv);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-blue-700 dark:text-blue-400" />
            Reportes y rentabilidad
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Filtrá por fechas, exportá ventas a CSV y consultá medios de pago y cajas.
          </p>
        </div>
        <button onClick={handleExport} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-700 text-white text-xs font-semibold cursor-pointer self-start">
          <Download className="w-4 h-4" /> Exportar CSV
        </button>
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
        <span className="text-xs text-slate-400">hasta</span>
        <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
        {(dateFrom || dateTo) && (
          <button onClick={() => { setDateFrom(''); setDateTo(''); }} className="text-xs text-blue-700 dark:text-blue-400 cursor-pointer">Limpiar</button>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500">Facturación</div>
          <div className="font-display text-2xl font-bold tabular-nums">{formatARS(summary.revenue)}</div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500">Ganancia estimada</div>
          <div className="font-display text-2xl font-bold tabular-nums text-emerald-600">{formatARS(summary.profit)}</div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500">Ventas completadas</div>
          <div className="font-display text-2xl font-bold tabular-nums">{summary.count}</div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500">Stock valorizado (costo)</div>
          <div className="font-display text-2xl font-bold tabular-nums">{formatARS(summary.stockValuation)}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="font-display font-semibold text-sm mb-3">Ventas por medio de pago</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.paymentChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                <YAxis tick={{ fontSize: 11 }} stroke="#94a3b8" />
                <Tooltip
                  formatter={(value) => formatARS(Number(value))}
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
                <Bar dataKey="total" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
          <h2 className="font-display font-semibold text-sm">Ventas por caja</h2>
          {summary.byRegister.length === 0 ? (
            <p className="text-xs text-slate-500">Sin datos en el período.</p>
          ) : summary.byRegister.map(([reg, val]) => (
            <div key={reg} className="flex justify-between py-2 border-b last:border-0 border-slate-100 dark:border-slate-800 text-sm">
              <span>{reg}</span>
              <span className="font-mono font-semibold tabular-nums">{formatARS(val)}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Immutable Sales History */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 font-display font-semibold text-sm">
          Historial de ventas (inmutable — las anulaciones devuelven stock)
        </div>
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            <tr>
              <th className="py-3 px-4">Fecha</th>
              <th className="py-3 px-4">Ticket</th>
              <th className="py-3 px-4">Cliente / Caja</th>
              <th className="py-3 px-4">Estado</th>
              <th className="py-3 px-4 text-right">Total</th>
              <th className="py-3 px-4 text-right">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredSales.slice(0, 40).map((s) => (
              <tr key={s.id}>
                <td className="py-3 px-4 font-mono text-xs tabular-nums">{formatDateTime(s.createdAt)}</td>
                <td className="py-3 px-4 font-mono text-xs">{s.saleNumber}</td>
                <td className="py-3 px-4 text-xs">{s.customerName || 'Consumidor Final'} · {s.registerName}</td>
                <td className="py-3 px-4 text-xs font-medium">{s.status === 'cancelled' ? <span className="text-red-600">Anulada</span> : <span className="text-emerald-600">Completada</span>}</td>
                <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">{formatARS(s.total)}</td>
                <td className="py-3 px-4 text-right">
                  {s.status === 'completed' && (
                    <button onClick={() => handleCancelSale(s)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-200 dark:border-red-900 text-red-600 text-xs cursor-pointer">
                      <RotateCcw className="w-3 h-3" /> Anular
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
