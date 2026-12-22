import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDownUp, Search, Warehouse, X } from 'lucide-react';
import {
  applyStockMovement,
  fetchInventoryMovements,
  fetchProducts,
} from '../../services/firestoreService';
import { useAppStore } from '../../stores/useAppStore';
import { InventoryMovement, InventoryMovementType, Product } from '../../types';
import { formatARS, formatDateTime, formatQty } from '../../utils/format';

export function InventoryView() {
  const tenant = useAppStore((s) => s.tenant);
  const userProfile = useAppStore((s) => s.userProfile);
  const notify = useAppStore((s) => s.notify);

  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [tab, setTab] = useState<'stock' | 'movements' | 'alerts'>('stock');
  const [search, setSearch] = useState('');
  const [modalProduct, setModalProduct] = useState<Product | null>(null);
  const [movType, setMovType] = useState<InventoryMovementType>('entry');
  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState('');

  const load = async () => {
    if (!tenant) return;
    const [p, m] = await Promise.all([
      fetchProducts(tenant.id, 300),
      fetchInventoryMovements(tenant.id, 120),
    ]);
    setProducts(p.filter((x) => x.itemType === 'product'));
    setMovements(m);
  };

  useEffect(() => {
    load();
  }, [tenant?.id]);

  const valuation = useMemo(() => {
    const costVal = products.reduce((acc, p) => acc + p.stock * p.costPrice, 0);
    const saleVal = products.reduce((acc, p) => acc + p.stock * p.salePrice, 0);
    const outCount = products.filter((p) => p.stock <= 0).length;
    const lowCount = products.filter((p) => p.stock > 0 && p.stock <= p.minStock).length;
    return { costVal, saleVal, outCount, lowCount };
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (tab === 'alerts' && p.stock > p.minStock) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.internalCode.toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q) ||
        (p.primaryLocationCode || '').toLowerCase().includes(q)
      );
    });
  }, [products, search, tab]);

  const handleApplyMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenant || !userProfile || !modalProduct) return;
    const isNegative = ['exit', 'loss', 'breakage', 'transfer'].includes(movType);
    const signedQty = isNegative ? -Math.abs(qty) : Math.abs(qty);
    try {
      await applyStockMovement({
        tenantId: tenant.id,
        productId: modalProduct.id,
        type: movType,
        quantity: signedQty,
        reason: reason || `Movimiento ${movType}`,
        userUid: userProfile.uid,
        userName: userProfile.displayName,
      });
      notify('Stock actualizado y movimiento registrado.', 'success');
      setModalProduct(null);
      setReason('');
      setQty(1);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error registrando movimiento.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Warehouse className="w-6 h-6 text-blue-700 dark:text-blue-400" />
          Inventario y movimientos
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Control transaccional de entradas, salidas, ajustes, pérdidas, devoluciones y valorización.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500">Valorizado al costo</div>
          <div className="font-display text-xl font-bold tabular-nums">{formatARS(valuation.costVal)}</div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500">Valorizado a venta</div>
          <div className="font-display text-xl font-bold tabular-nums">{formatARS(valuation.saleVal)}</div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-amber-700 dark:text-amber-400">Stock mínimo</div>
          <div className="font-display text-xl font-bold tabular-nums">{valuation.lowCount}</div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-red-700 dark:text-red-400">Agotados</div>
          <div className="font-display text-xl font-bold tabular-nums">{valuation.outCount}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 rounded-lg">
          {([['stock', 'Existencias'], ['alerts', 'Alertas'], ['movements', 'Historial']] as const).map(([id, label]) => (
            <button key={id} onClick={() => setTab(id)} className={`px-3.5 py-2 rounded-md text-xs font-medium cursor-pointer ${tab === id ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-500'}`}>{label}</button>
          ))}
        </div>
        {tab !== 'movements' && (
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar código, barras o ubicación..." className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
          </div>
        )}
      </div>

      {tab === 'movements' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4">Fecha</th>
                <th className="py-3 px-4">Producto</th>
                <th className="py-3 px-4">Motivo</th>
                <th className="py-3 px-4 text-right">Cant.</th>
                <th className="py-3 px-4 text-right">Antes → Después</th>
                <th className="py-3 px-4">Usuario</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {movements.length === 0 ? (
                <tr><td colSpan={6} className="py-8 text-center text-slate-500">Sin movimientos registrados todavía.</td></tr>
              ) : movements.map((m) => (
                <tr key={m.id}>
                  <td className="py-3 px-4 font-mono text-xs tabular-nums">{formatDateTime(m.createdAt)}</td>
                  <td className="py-3 px-4 font-medium">{m.productName}</td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">{m.reason}</td>
                  <td className={`py-3 px-4 text-right font-mono font-semibold tabular-nums ${m.quantity >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    {m.quantity >= 0 ? `+${formatQty(m.quantity)}` : formatQty(m.quantity)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{formatQty(m.prevStock)} → {formatQty(m.nextStock)}</td>
                  <td className="py-3 px-4 text-xs">{m.userName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4">Producto</th>
                <th className="py-3 px-4">Ubicación</th>
                <th className="py-3 px-4 text-right">Stock actual</th>
                <th className="py-3 px-4 text-right">Mínimo</th>
                <th className="py-3 px-4 text-right">Ajustar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((p) => (
                <tr key={p.id}>
                  <td className="py-3 px-4">
                    <div className="font-medium">{p.name}</div>
                    <div className="text-xs font-mono text-slate-500">{p.internalCode}</div>
                  </td>
                  <td className="py-3 px-4 font-mono font-bold text-amber-700 dark:text-amber-400">
                    {p.primaryLocationCode || '—'}
                  </td>
                  <td className={`py-3 px-4 text-right font-mono font-semibold tabular-nums ${p.stock <= 0 ? 'text-red-600' : p.stock <= p.minStock ? 'text-amber-600' : ''}`}>
                    {formatQty(p.stock)} {p.unit}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-500">{formatQty(p.minStock)}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => {
                        setModalProduct(p);
                        setMovType('entry');
                        setQty(1);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <ArrowDownUp className="w-3.5 h-3.5" />
                      Mover
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleApplyMovement} className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 space-y-4 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold">Movimiento de inventario</h3>
                <p className="text-xs text-slate-500">{modalProduct.name} · Actual: {formatQty(modalProduct.stock)} {modalProduct.unit}</p>
              </div>
              <button type="button" onClick={() => setModalProduct(null)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-3 text-sm">
              <div>
                <label className="text-xs text-slate-500">Tipo de movimiento</label>
                <select value={movType} onChange={(e) => setMovType(e.target.value as InventoryMovementType)} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                  <option value="entry">Entrada de mercadería (+)</option>
                  <option value="adjustment">Ajuste positivo / conteo (+)</option>
                  <option value="return">Devolución cliente (+)</option>
                  <option value="exit">Salida manual (-)</option>
                  <option value="loss">Pérdida (-)</option>
                  <option value="breakage">Rotura (-)</option>
                  <option value="transfer">Transferencia sucursal (-)</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-500">Cantidad ({modalProduct.unit})</label>
                <input type="number" step="any" min={0.01} required value={qty} onChange={(e) => setQty(Number(e.target.value))} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono tabular-nums" />
              </div>
              <div>
                <label className="text-xs text-slate-500">Motivo / observación</label>
                <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ej: Conteo físico depósito" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalProduct(null)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm cursor-pointer">Cancelar</button>
              <button type="submit" className="px-5 py-2 rounded-lg bg-blue-700 text-white text-sm font-semibold cursor-pointer">Aplicar</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
