import React, { useEffect, useState } from 'react';
import { FileText, MessageCircle, Plus, Printer, ShoppingCart, X } from 'lucide-react';
import {
  completeSaleTransaction,
  fetchCashRegisters,
  fetchProducts,
  fetchQuotations,
  saveQuotation,
} from '../../services/firestoreService';
import { useAppStore } from '../../stores/useAppStore';
import { CashRegister, Product, Quotation, SaleItem } from '../../types';
import { addDaysIso, buildWhatsAppLink, formatARS, formatDate, formatQty, makeId } from '../../utils/format';

export function QuotationsView() {
  const tenant = useAppStore((s) => s.tenant);
  const userProfile = useAppStore((s) => s.userProfile);
  const notify = useAppStore((s) => s.notify);

  const [quotes, setQuotes] = useState<Quotation[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [registers, setRegisters] = useState<CashRegister[]>([]);
  const [openForm, setOpenForm] = useState(false);

  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [items, setItems] = useState<SaleItem[]>([]);
  const [pickProdId, setPickProdId] = useState('');
  const [pickQty, setPickQty] = useState(1);
  const [discount, setDiscount] = useState(0);
  const [printQuote, setPrintQuote] = useState<Quotation | null>(null);

  const load = async () => {
    if (!tenant) return;
    const [q, p, r] = await Promise.all([
      fetchQuotations(tenant.id),
      fetchProducts(tenant.id, 300),
      fetchCashRegisters(tenant.id),
    ]);
    setQuotes(q);
    setProducts(p.filter((x) => x.active));
    setRegisters(r);
  };

  useEffect(() => {
    load();
  }, [tenant?.id]);

  const addItemToQuote = () => {
    const p = products.find((x) => x.id === pickProdId);
    if (!p) return;
    setItems((prev) => [
      ...prev,
      {
        productId: p.id,
        itemType: p.itemType,
        name: p.name,
        internalCode: p.internalCode,
        unit: p.unit,
        quantity: pickQty,
        costPrice: p.costPrice,
        unitPrice: p.salePrice,
        discountPercent: 0,
        subtotal: Number((pickQty * p.salePrice).toFixed(2)),
      },
    ]);
    setPickProdId('');
    setPickQty(1);
  };

  const subtotal = items.reduce((a, i) => a + i.subtotal, 0);
  const total = Math.max(0, Math.round(subtotal * (1 - discount / 100)));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenant || !userProfile || items.length === 0) return;
    const q: Quotation = {
      id: makeId('quo'),
      tenantId: tenant.id,
      quoteNumber: `P-${String(Date.now()).slice(-5)}`,
      customerName: custName || 'Consumidor Final',
      customerPhone: custPhone,
      items,
      subtotal,
      discountPercent: discount,
      total,
      validUntil: addDaysIso(undefined, 7),
      status: 'draft',
      createdBy: userProfile.displayName,
      createdAt: new Date().toISOString(),
    };
    await saveQuotation(tenant.id, q);
    notify('Presupuesto guardado (no descuenta stock hasta convertirse en venta).', 'success');
    setOpenForm(false);
    setItems([]);
    setCustName('');
    setCustPhone('');
    setDiscount(0);
    await load();
  };

  const convertToSale = async (q: Quotation) => {
    if (!tenant || !userProfile || !registers[0]) {
      notify('Necesitás al menos una caja creada para convertir en venta.', 'warning');
      return;
    }
    try {
      await completeSaleTransaction({
        tenantId: tenant.id,
        register: registers[0],
        sellerUid: userProfile.uid,
        sellerName: userProfile.displayName,
        items: q.items,
        subtotal: q.subtotal,
        generalDiscountPercent: q.discountPercent,
        discountAmount: q.subtotal - q.total,
        total: q.total,
        payments: [{ method: 'Efectivo', amount: q.total }],
        paidAmount: q.total,
        changeAmount: 0,
        fiscalType: 'internal_ticket',
        notes: `Convertido desde presupuesto ${q.quoteNumber}`,
      });
      await saveQuotation(tenant.id, { ...q, status: 'converted' });
      notify(`Presupuesto ${q.quoteNumber} convertido en venta y descontado del stock.`, 'success');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error convirtiendo presupuesto.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <FileText className="w-6 h-6 text-blue-700 dark:text-blue-400" />
            Presupuestos
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Enviá cotizaciones por WhatsApp o imprimilas. No descuentan stock hasta convertirse en venta.
          </p>
        </div>
        <button onClick={() => setOpenForm(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold cursor-pointer self-start">
          <Plus className="w-4 h-4" /> Nuevo presupuesto
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {quotes.map((q) => (
          <div key={q.id} className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-mono text-xs text-slate-500">{q.quoteNumber} · Vence {formatDate(q.validUntil)}</div>
                <div className="font-semibold text-base">{q.customerName}</div>
              </div>
              <span className="font-mono font-bold text-lg tabular-nums">{formatARS(q.total)}</span>
            </div>
            <div className="text-xs text-slate-500">
              {q.items.length} artículos · Estado: <strong className={q.status === 'converted' ? 'text-emerald-600' : ''}>{q.status === 'converted' ? 'Convertido en venta' : 'Pendiente'}</strong>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <button onClick={() => setPrintQuote(q)} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs inline-flex items-center gap-1 cursor-pointer">
                <Printer className="w-3.5 h-3.5" /> Imprimir
              </button>
              <a
                href={buildWhatsAppLink(q.customerPhone, `Presupuesto ${q.quoteNumber} de ${tenant?.name}: Total ${formatARS(q.total)}. Válido hasta ${formatDate(q.validUntil)}.`)}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1"
              >
                <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
              </a>
              {q.status !== 'converted' && (
                <button onClick={() => convertToSale(q)} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer">
                  <ShoppingCart className="w-3.5 h-3.5" /> Convertir
                </button>
              )}
            </div>
          </div>
        ))}
        {quotes.length === 0 && (
          <div className="col-span-full py-12 text-center text-sm text-slate-500 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl">
            Todavía no hay presupuestos creados.
          </div>
        )}
      </div>

      {openForm && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 border border-slate-200 dark:border-slate-800 text-sm">
            <div className="flex justify-between items-center">
              <h3 className="font-display font-bold text-lg">Nuevo presupuesto</h3>
              <button type="button" onClick={() => setOpenForm(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input required value={custName} onChange={(e) => setCustName(e.target.value)} placeholder="Cliente *" className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
              <input value={custPhone} onChange={(e) => setCustPhone(e.target.value)} placeholder="WhatsApp" className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
            </div>
            <div className="flex gap-2">
              <select value={pickProdId} onChange={(e) => setPickProdId(e.target.value)} className="flex-1 h-10 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                <option value="">Elegir producto/servicio...</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({formatARS(p.salePrice)})</option>)}
              </select>
              <input type="number" step="any" min={0.1} value={pickQty} onChange={(e) => setPickQty(Number(e.target.value))} className="w-20 h-10 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono" />
              <button type="button" onClick={addItemToQuote} className="px-3 h-10 rounded-lg bg-slate-900 dark:bg-blue-700 text-white text-xs cursor-pointer">Sumar</button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
              {items.map((i, idx) => (
                <div key={idx} className="px-3 py-2 flex justify-between text-xs">
                  <span>{formatQty(i.quantity)} x {i.name}</span>
                  <span className="font-mono">{formatARS(i.subtotal)}</span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between">
              <label className="text-xs text-slate-500">Descuento % <input type="number" min={0} max={100} value={discount} onChange={(e) => setDiscount(Number(e.target.value))} className="w-16 ml-1 h-8 px-2 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
              <span className="font-display text-xl font-bold tabular-nums">{formatARS(total)}</span>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setOpenForm(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer">Cancelar</button>
              <button type="submit" disabled={items.length === 0} className="px-5 py-2 rounded-lg bg-blue-700 text-white font-semibold disabled:opacity-40 cursor-pointer">Guardar presupuesto</button>
            </div>
          </form>
        </div>
      )}

      {printQuote && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="print-area bg-white text-slate-900 p-5 border border-slate-300 rounded-lg space-y-3 text-sm">
              <div className="flex justify-between">
                <div>
                  <div className="font-bold text-lg">{tenant?.name}</div>
                  <div className="text-xs text-slate-500">Presupuesto {printQuote.quoteNumber}</div>
                </div>
                <div className="text-right text-xs">
                  <div>Válido hasta: {formatDate(printQuote.validUntil)}</div>
                  <div className="font-semibold">{printQuote.customerName}</div>
                </div>
              </div>
              <div className="divide-y divide-slate-200 border-y border-slate-200 text-xs">
                {printQuote.items.map((i, idx) => (
                  <div key={idx} className="py-2 flex justify-between">
                    <span>{formatQty(i.quantity)} {i.unit} · {i.name}</span>
                    <span className="font-mono">{formatARS(i.subtotal)}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between font-bold text-base">
                <span>TOTAL PRESUPUESTO</span>
                <span className="font-mono">{formatARS(printQuote.total)}</span>
              </div>
            </div>
            <div className="flex gap-2 no-print">
              <button onClick={() => setPrintQuote(null)} className="flex-1 h-10 rounded-lg border border-slate-300 dark:border-slate-700 text-sm cursor-pointer">Cerrar</button>
              <button onClick={() => window.print()} className="flex-1 h-10 rounded-lg bg-blue-700 text-white text-sm font-semibold cursor-pointer">Imprimir / PDF</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
