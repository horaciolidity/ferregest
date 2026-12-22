import React, { useEffect, useState } from 'react';
import { Plus, Truck, X } from 'lucide-react';
import {
  confirmPurchaseTransaction,
  fetchProducts,
  fetchPurchases,
  fetchSuppliers,
  saveSupplier,
} from '../../services/firestoreService';
import { useAppStore } from '../../stores/useAppStore';
import { Product, Purchase, Supplier } from '../../types';
import { formatARS, formatDateTime, makeId } from '../../utils/format';

export function SuppliersView() {
  const tenant = useAppStore((s) => s.tenant);
  const userProfile = useAppStore((s) => s.userProfile);
  const notify = useAppStore((s) => s.notify);

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [supOpen, setSupOpen] = useState(false);
  const [purOpen, setPurOpen] = useState(false);

  const [supDraft, setSupDraft] = useState<Partial<Supplier>>({});
  const [purSupplierId, setPurSupplierId] = useState('');
  const [purInvoice, setPurInvoice] = useState('');
  const [purProductId, setPurProductId] = useState('');
  const [purQty, setPurQty] = useState(10);
  const [purUnitCost, setPurUnitCost] = useState(0);
  const [purMargin, setPurMargin] = useState(45);

  const load = async () => {
    if (!tenant) return;
    const [s, p, prods] = await Promise.all([
      fetchSuppliers(tenant.id),
      fetchPurchases(tenant.id),
      fetchProducts(tenant.id, 300),
    ]);
    setSuppliers(s);
    setPurchases(p);
    setProducts(prods.filter((x) => x.itemType === 'product'));
  };

  useEffect(() => {
    load();
  }, [tenant?.id]);

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenant || !supDraft.company?.trim()) return;
    const sup: Supplier = {
      id: makeId('sup'),
      tenantId: tenant.id,
      name: supDraft.name || supDraft.company.trim(),
      company: supDraft.company.trim(),
      cuit: supDraft.cuit || '',
      phone: supDraft.phone || '',
      email: supDraft.email || '',
      address: supDraft.address || '',
      categories: supDraft.categories || '',
      pendingDebt: 0,
      createdAt: new Date().toISOString(),
    };
    await saveSupplier(tenant.id, sup);
    notify('Proveedor registrado.', 'success');
    setSupOpen(false);
    setSupDraft({});
    await load();
  };

  const handleConfirmPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenant || !userProfile || !purProductId || !purSupplierId) return;
    const sup = suppliers.find((s) => s.id === purSupplierId);
    const prod = products.find((p) => p.id === purProductId);
    if (!sup || !prod) return;
    const newSalePrice = Math.round(purUnitCost * (1 + purMargin / 100));
    try {
      await confirmPurchaseTransaction({
        tenantId: tenant.id,
        purchase: {
          supplierId: sup.id,
          supplierName: sup.company,
          invoiceNumber: purInvoice || `C-${String(Date.now()).slice(-5)}`,
          items: [
            {
              productId: prod.id,
              productName: prod.name,
              quantity: purQty,
              unitCost: purUnitCost,
              newMarginPercent: purMargin,
              newSalePrice,
              subtotal: purQty * purUnitCost,
            },
          ],
          total: purQty * purUnitCost,
          paymentStatus: 'paid',
          userUid: userProfile.uid,
          userName: userProfile.displayName,
        },
      });
      notify(`Compra confirmada. Stock, costo y precio de venta (${formatARS(newSalePrice)}) actualizados.`, 'success');
      setPurOpen(false);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error registrando compra.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <Truck className="w-6 h-6 text-blue-700 dark:text-blue-400" />
            Proveedores y compras
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Al confirmar una compra se actualizan automáticamente stock, costo y precio sugerido por margen.
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setSupOpen(true)} className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer">+ Proveedor</button>
          <button onClick={() => setPurOpen(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold cursor-pointer">
            <Plus className="w-4 h-4" /> Registrar compra
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {suppliers.map((s) => (
          <div key={s.id} className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
            <div className="font-semibold text-base">{s.company}</div>
            <div className="text-xs text-slate-500">{s.name} {s.cuit ? `· CUIT ${s.cuit}` : ''}</div>
            <div className="text-xs text-slate-600 dark:text-slate-400">{s.phone || s.email || 'Sin contacto'}</div>
          </div>
        ))}
        {suppliers.length === 0 && (
          <div className="col-span-full py-10 text-center text-sm text-slate-500 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl">
            Agregá tu primer proveedor para registrar compras de mercadería.
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 font-display font-semibold text-sm">
          Historial de compras
        </div>
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            <tr>
              <th className="py-3 px-4">Fecha</th>
              <th className="py-3 px-4">Comprobante</th>
              <th className="py-3 px-4">Proveedor</th>
              <th className="py-3 px-4 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {purchases.length === 0 ? (
              <tr><td colSpan={4} className="py-8 text-center text-slate-500">Sin compras registradas.</td></tr>
            ) : purchases.map((p) => (
              <tr key={p.id}>
                <td className="py-3 px-4 font-mono text-xs tabular-nums">{formatDateTime(p.createdAt)}</td>
                <td className="py-3 px-4 font-mono text-xs">{p.invoiceNumber}</td>
                <td className="py-3 px-4 font-medium">{p.supplierName}</td>
                <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">{formatARS(p.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {supOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveSupplier} className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 space-y-3 border border-slate-200 dark:border-slate-800 text-sm">
            <div className="flex justify-between items-center">
              <h3 className="font-display font-bold">Nuevo proveedor</h3>
              <button type="button" onClick={() => setSupOpen(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <input required value={supDraft.company || ''} onChange={(e) => setSupDraft({ ...supDraft, company: e.target.value })} placeholder="Empresa / Razón social *" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
            <input value={supDraft.name || ''} onChange={(e) => setSupDraft({ ...supDraft, name: e.target.value })} placeholder="Contacto" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
            <input value={supDraft.cuit || ''} onChange={(e) => setSupDraft({ ...supDraft, cuit: e.target.value })} placeholder="CUIT" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono" />
            <input value={supDraft.phone || ''} onChange={(e) => setSupDraft({ ...supDraft, phone: e.target.value })} placeholder="Teléfono / Email" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setSupOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer">Cancelar</button>
              <button type="submit" className="px-5 py-2 rounded-lg bg-blue-700 text-white font-semibold cursor-pointer">Guardar</button>
            </div>
          </form>
        </div>
      )}

      {purOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleConfirmPurchase} className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 space-y-3 border border-slate-200 dark:border-slate-800 text-sm">
            <div className="flex justify-between items-center">
              <h3 className="font-display font-bold">Registrar compra de mercadería</h3>
              <button type="button" onClick={() => setPurOpen(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <select required value={purSupplierId} onChange={(e) => setPurSupplierId(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
              <option value="">Seleccionar proveedor...</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.company}</option>)}
            </select>
            <input value={purInvoice} onChange={(e) => setPurInvoice(e.target.value)} placeholder="N° comprobante / remito" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono" />
            <select
              required
              value={purProductId}
              onChange={(e) => {
                setPurProductId(e.target.value);
                const found = products.find((x) => x.id === e.target.value);
                if (found) setPurUnitCost(found.costPrice);
              }}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="">Seleccionar producto...</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.unit})</option>)}
            </select>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[11px] text-slate-500">Cantidad</label>
                <input type="number" step="any" min={0.1} required value={purQty} onChange={(e) => setPurQty(Number(e.target.value))} className="w-full h-10 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono tabular-nums" />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Costo unit.</label>
                <input type="number" step="any" min={0} required value={purUnitCost} onChange={(e) => setPurUnitCost(Number(e.target.value))} className="w-full h-10 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono tabular-nums" />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Margen %</label>
                <input type="number" value={purMargin} onChange={(e) => setPurMargin(Number(e.target.value))} className="w-full h-10 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono tabular-nums" />
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 text-xs flex justify-between tabular-nums">
              <span>Nuevo precio venta sugerido:</span>
              <strong className="font-mono">{formatARS(Math.round(purUnitCost * (1 + purMargin / 100)))}</strong>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPurOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer">Cancelar</button>
              <button type="submit" className="px-5 py-2 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer">Confirmar compra</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
