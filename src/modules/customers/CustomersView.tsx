import React, { useEffect, useMemo, useState } from 'react';
import { Download, MessageCircle, Plus, Search, Wallet, X } from 'lucide-react';
import {
  fetchCustomerPayments,
  fetchCustomers,
  registerCustomerPayment,
  saveCustomer,
} from '../../services/firestoreService';
import { useAppStore } from '../../stores/useAppStore';
import { Customer, CustomerPayment } from '../../types';
import {
  buildCsv,
  buildWhatsAppLink,
  downloadFile,
  formatARS,
  formatDateTime,
  makeId,
} from '../../utils/format';

export function CustomersView() {
  const tenant = useAppStore((s) => s.tenant);
  const userProfile = useAppStore((s) => s.userProfile);
  const notify = useAppStore((s) => s.notify);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [payments, setPayments] = useState<CustomerPayment[]>([]);
  const [search, setSearch] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState<Partial<Customer>>({});

  const [payCustomer, setPayCustomer] = useState<Customer | null>(null);
  const [payAmount, setPayAmount] = useState(0);
  const [payMethod, setPayMethod] = useState('Efectivo');
  const [payNotes, setPayNotes] = useState('');

  const load = async () => {
    if (!tenant) return;
    const [c, p] = await Promise.all([
      fetchCustomers(tenant.id, 150),
      fetchCustomerPayments(tenant.id),
    ]);
    setCustomers(c);
    setPayments(p);
  };

  useEffect(() => {
    load();
  }, [tenant?.id]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        `${c.firstName} ${c.lastName || ''}`.toLowerCase().includes(q) ||
        (c.businessName || '').toLowerCase().includes(q) ||
        (c.cuit || '').includes(q) ||
        (c.dni || '').includes(q)
    );
  }, [customers, search]);

  const totalDebt = customers.reduce((acc, c) => acc + (c.currentDebt || 0), 0);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenant || !draft.firstName?.trim()) return;
    const now = new Date().toISOString();
    const record: Customer = {
      id: draft.id || makeId('cust'),
      tenantId: tenant.id,
      firstName: draft.firstName.trim(),
      lastName: draft.lastName || '',
      businessName: draft.businessName || '',
      dni: draft.dni || '',
      cuit: draft.cuit || '',
      phone: draft.phone || '',
      whatsapp: draft.whatsapp || draft.phone || '',
      email: draft.email || '',
      address: draft.address || '',
      notes: draft.notes || '',
      creditLimit: Number(draft.creditLimit || 0),
      currentDebt: Number(draft.currentDebt || 0),
      creditBalance: Number(draft.creditBalance || 0),
      totalPurchases: Number(draft.totalPurchases || 0),
      createdAt: draft.createdAt || now,
      updatedAt: now,
    };
    try {
      await saveCustomer(tenant.id, record);
      notify('Cliente guardado.', 'success');
      setEditorOpen(false);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error guardando cliente.', 'error');
    }
  };

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenant || !userProfile || !payCustomer || payAmount <= 0) return;
    try {
      await registerCustomerPayment({
        tenantId: tenant.id,
        customer: payCustomer,
        amount: payAmount,
        method: payMethod,
        notes: payNotes,
        userUid: userProfile.uid,
        userName: userProfile.displayName,
      });
      notify('Pago registrado en cuenta corriente.', 'success');
      setPayCustomer(null);
      setPayAmount(0);
      setPayNotes('');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error registrando pago.', 'error');
    }
  };

  const handleExport = () => {
    const csv = buildCsv(
      ['nombre', 'razon_social', 'cuit_dni', 'telefono', 'deuda_actual', 'limite_credito', 'saldo_favor'],
      customers.map((c) => [
        `${c.firstName} ${c.lastName || ''}`.trim(),
        c.businessName || '',
        c.cuit || c.dni || '',
        c.whatsapp || c.phone || '',
        c.currentDebt,
        c.creditLimit,
        c.creditBalance,
      ])
    );
    downloadFile('clientes-cuentas-corrientes.csv', csv);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Clientes y cuentas corrientes</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 tabular-nums">
            Total por cobrar: <strong className="text-slate-900 dark:text-white">{formatARS(totalDebt)}</strong> · {customers.length} clientes
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={handleExport} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer">
            <Download className="w-3.5 h-3.5" />
            Exportar
          </button>
          <button
            onClick={() => { setDraft({ creditLimit: 150000, currentDebt: 0, creditBalance: 0 }); setEditorOpen(true); }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nuevo cliente
          </button>
        </div>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar cliente por nombre, razón social, DNI o CUIT..." className="w-full h-11 pl-9 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            <tr>
              <th className="py-3 px-4">Cliente</th>
              <th className="py-3 px-4">Contacto</th>
              <th className="py-3 px-4 text-right">Límite crédito</th>
              <th className="py-3 px-4 text-right">Deuda pendiente</th>
              <th className="py-3 px-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.length === 0 ? (
              <tr><td colSpan={5} className="py-10 text-center text-slate-500">Sin clientes registrados.</td></tr>
            ) : filtered.map((c) => (
              <tr key={c.id}>
                <td className="py-3 px-4">
                  <div className="font-medium">{c.firstName} {c.lastName}</div>
                  <div className="text-xs text-slate-500">{c.businessName || c.cuit || c.dni || '—'}</div>
                </td>
                <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">{c.whatsapp || c.phone || '—'}</td>
                <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{formatARS(c.creditLimit)}</td>
                <td className={`py-3 px-4 text-right font-mono font-bold tabular-nums ${c.currentDebt > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-600'}`}>
                  {formatARS(c.currentDebt)}
                  {c.creditBalance > 0 && <div className="text-[11px] font-normal text-emerald-600">Saldo a favor: {formatARS(c.creditBalance)}</div>}
                </td>
                <td className="py-3 px-4 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <button onClick={() => { setPayCustomer(c); setPayAmount(c.currentDebt || 0); }} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs cursor-pointer">
                      <Wallet className="w-3.5 h-3.5" /> Pago
                    </button>
                    <a
                      href={buildWhatsAppLink(
                        c.whatsapp || c.phone,
                        `Hola ${c.firstName}, te compartimos el resumen de tu cuenta corriente en ${tenant?.name || 'nuestra ferretería'}. Saldo pendiente: ${formatARS(c.currentDebt)}.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-emerald-700 dark:text-emerald-400"
                      title="Enviar resumen por WhatsApp"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </a>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {payments.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 font-display font-semibold text-sm">
            Últimos pagos recibidos
          </div>
          <table className="w-full text-xs text-left">
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {payments.slice(0, 10).map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 px-4 font-mono tabular-nums">{formatDateTime(p.createdAt)}</td>
                  <td className="py-2.5 px-4 font-medium">{p.customerName}</td>
                  <td className="py-2.5 px-4 text-slate-500">{p.method}</td>
                  <td className="py-2.5 px-4 text-right font-mono font-semibold text-emerald-600 tabular-nums">{formatARS(p.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 space-y-3 border border-slate-200 dark:border-slate-800 text-sm">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg">Datos del cliente</h3>
              <button type="button" onClick={() => setEditorOpen(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input required value={draft.firstName || ''} onChange={(e) => setDraft({ ...draft, firstName: e.target.value })} placeholder="Nombre *" className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
              <input value={draft.lastName || ''} onChange={(e) => setDraft({ ...draft, lastName: e.target.value })} placeholder="Apellido" className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
            </div>
            <input value={draft.businessName || ''} onChange={(e) => setDraft({ ...draft, businessName: e.target.value })} placeholder="Razón social (opcional)" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
            <div className="grid grid-cols-2 gap-2">
              <input value={draft.cuit || ''} onChange={(e) => setDraft({ ...draft, cuit: e.target.value })} placeholder="CUIT / DNI" className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono" />
              <input value={draft.whatsapp || ''} onChange={(e) => setDraft({ ...draft, whatsapp: e.target.value })} placeholder="WhatsApp" className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
            </div>
            <input value={draft.address || ''} onChange={(e) => setDraft({ ...draft, address: e.target.value })} placeholder="Dirección" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
            <div>
              <label className="text-xs text-slate-500">Límite de crédito (ARS)</label>
              <input type="number" value={draft.creditLimit ?? 0} onChange={(e) => setDraft({ ...draft, creditLimit: Number(e.target.value) })} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono tabular-nums" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditorOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer">Cancelar</button>
              <button type="submit" className="px-5 py-2 rounded-lg bg-blue-700 text-white font-semibold cursor-pointer">Guardar</button>
            </div>
          </form>
        </div>
      )}

      {payCustomer && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handlePayment} className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-6 space-y-4 border border-slate-200 dark:border-slate-800">
            <h3 className="font-display font-bold">Registrar pago — {payCustomer.firstName}</h3>
            <div className="text-xs text-slate-500 tabular-nums">Deuda actual: <strong>{formatARS(payCustomer.currentDebt)}</strong></div>
            <input type="number" step="any" min={1} required value={payAmount} onChange={(e) => setPayAmount(Number(e.target.value))} className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono text-lg tabular-nums" />
            <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
              <option value="Efectivo">Efectivo</option>
              <option value="Transferencia">Transferencia</option>
              <option value="Mercado Pago">Mercado Pago</option>
              <option value="Tarjeta">Tarjeta</option>
            </select>
            <input value={payNotes} onChange={(e) => setPayNotes(e.target.value)} placeholder="Referencia o comprobante" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPayCustomer(null)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm cursor-pointer">Cancelar</button>
              <button type="submit" className="px-5 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold cursor-pointer">Registrar pago</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
