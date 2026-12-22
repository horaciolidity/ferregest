import { useEffect, useMemo, useRef, useState } from 'react';
import {
  MapPin,
  Minus,
  PauseCircle,
  PlayCircle,
  Plus,
  Printer,
  Search,
  ShoppingCart,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  completeSaleTransaction,
  fetchCashRegisters,
  fetchCustomers,
  fetchPriceLists,
  fetchProducts,
  saveCustomer,
  updateDisplaySnapshot,
} from '../../services/firestoreService';
import { useAppStore } from '../../stores/useAppStore';
import {
  CashRegister,
  Customer,
  PriceList,
  Product,
  Sale,
  SaleItem,
  SalePayment,
} from '../../types';
import {
  formatARS,
  formatDateTime,
  formatQty,
  makeId,
  PAYMENT_METHODS,
} from '../../utils/format';

export function PosView() {
  const tenant = useAppStore((s) => s.tenant);
  const userProfile = useAppStore((s) => s.userProfile);
  const activeRegisterId = useAppStore((s) => s.activeRegisterId);
  const setActiveRegisterId = useAppStore((s) => s.setActiveRegisterId);
  const suspendedSales = useAppStore((s) => s.suspendedSales);
  const addSuspendedSale = useAppStore((s) => s.addSuspendedSale);
  const removeSuspendedSale = useAppStore((s) => s.removeSuspendedSale);
  const notify = useAppStore((s) => s.notify);

  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [registers, setRegisters] = useState<CashRegister[]>([]);
  const [priceLists, setPriceLists] = useState<PriceList[]>([]);
  const [selectedListId, setSelectedListId] = useState<string>('base');

  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<SaleItem[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [generalDiscount, setGeneralDiscount] = useState(0);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [payments, setPayments] = useState<SalePayment[]>([{ method: 'Efectivo', amount: 0 }]);
  const [submitting, setSubmitting] = useState(false);
  const [completedSale, setCompletedSale] = useState<Sale | null>(null);
  const [suspendedOpen, setSuspendedOpen] = useState(false);
  const [quickCustOpen, setQuickCustOpen] = useState(false);
  const [quickCustName, setQuickCustName] = useState('');
  const [quickCustPhone, setQuickCustPhone] = useState('');

  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!tenant) return;
    Promise.all([
      fetchProducts(tenant.id, 300),
      fetchCustomers(tenant.id, 100),
      fetchCashRegisters(tenant.id),
      fetchPriceLists(tenant.id),
    ])
      .then(([p, c, r, pl]) => {
        setProducts(p.filter((x) => x.active));
        setCustomers(c);
        setRegisters(r);
        setPriceLists(pl.filter((x) => x.active));
        if (!activeRegisterId && r.length > 0) {
          const openReg = r.find((x) => x.status === 'open') || r[0];
          setActiveRegisterId(openReg.id);
        }
      })
      .catch((err) => notify(err instanceof Error ? err.message : 'Error cargando POS.', 'error'));
  }, [tenant?.id]);

  const activeRegister = registers.find((r) => r.id === activeRegisterId) || registers[0] || null;
  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId) || null;
  const activePriceList = priceLists.find((l) => l.id === selectedListId) || null;

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products.slice(0, 36);
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.internalCode.toLowerCase().includes(q) ||
          (p.barcode || '').toLowerCase().includes(q) ||
          (p.primaryLocationCode || '').toLowerCase().includes(q) ||
          (p.secondaryLocationCodes || []).some((c) => c.toLowerCase().includes(q))
      )
      .slice(0, 36);
  }, [products, search]);

  const totals = useMemo(() => {
    const subtotal = cart.reduce((acc, i) => acc + i.subtotal, 0);
    const discountAmount = Number(((subtotal * generalDiscount) / 100).toFixed(2));
    const total = Math.max(0, Number((subtotal - discountAmount).toFixed(2)));
    return { subtotal, discountAmount, total };
  }, [cart, generalDiscount]);

  // Debounced live sync to Customer Display
  useEffect(() => {
    if (!tenant || !activeRegister) return;
    const t = setTimeout(() => {
      updateDisplaySnapshot(tenant.id, activeRegister.id, {
        status: cart.length > 0 ? 'active' : 'idle',
        items: cart.map((i) => ({
          name: i.name,
          quantity: i.quantity,
          unit: i.unit,
          unitPrice: i.unitPrice,
          discount: i.discountPercent,
          subtotal: i.subtotal,
        })),
        subtotal: totals.subtotal,
        discountTotal: totals.discountAmount,
        total: totals.total,
        updatedAt: new Date().toISOString(),
      });
    }, 350);
    return () => clearTimeout(t);
  }, [cart, totals.subtotal, totals.discountAmount, totals.total, activeRegister?.id]);

  const computeUnitPrice = (p: Product): number => {
    if (!activePriceList) return p.salePrice;
    return Math.round(p.salePrice * (1 + activePriceList.adjustmentPercent / 100));
  };

  const addToCart = (p: Product) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === p.id);
      if (idx >= 0) {
        const next = [...prev];
        const qty = Number((next[idx].quantity + 1).toFixed(3));
        const unitPrice = next[idx].unitPrice;
        next[idx] = {
          ...next[idx],
          quantity: qty,
          subtotal: Number((qty * unitPrice * (1 - next[idx].discountPercent / 100)).toFixed(2)),
        };
        return next;
      }
      const unitPrice = computeUnitPrice(p);
      return [
        ...prev,
        {
          productId: p.id,
          itemType: p.itemType,
          name: p.name,
          internalCode: p.internalCode,
          primaryLocationCode: p.primaryLocationCode,
          unit: p.unit,
          quantity: 1,
          costPrice: p.costPrice,
          unitPrice,
          discountPercent: 0,
          subtotal: unitPrice,
        },
      ];
    });
  };

  const handleBarcodeEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || !search.trim()) return;
    const q = search.trim().toLowerCase();
    const exact = products.find(
      (p) => (p.barcode || '').toLowerCase() === q || p.internalCode.toLowerCase() === q
    );
    if (exact) {
      addToCart(exact);
      setSearch('');
      notify(`Agregado: ${exact.name}`, 'info');
    }
  };

  const updateCartItem = (productId: string, patch: Partial<SaleItem>) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.productId !== productId) return item;
        const merged = { ...item, ...patch };
        merged.quantity = Math.max(0.01, Number(merged.quantity) || 0.01);
        merged.discountPercent = Math.min(100, Math.max(0, Number(merged.discountPercent) || 0));
        merged.subtotal = Number((merged.quantity * merged.unitPrice * (1 - merged.discountPercent / 100)).toFixed(2));
        return merged;
      })
    );
  };

  const removeItem = (productId: string) => {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  };

  const suspendCurrent = () => {
    if (cart.length === 0) return;
    addSuspendedSale({
      id: makeId('susp'),
      label: selectedCustomer ? selectedCustomer.firstName : `Venta ${suspendedSales.length + 1}`,
      customerId: selectedCustomerId,
      customerName: selectedCustomer ? `${selectedCustomer.firstName} ${selectedCustomer.lastName || ''}`.trim() : undefined,
      items: cart,
      generalDiscountPercent: generalDiscount,
      createdAt: new Date().toISOString(),
    });
    setCart([]);
    setGeneralDiscount(0);
    setSelectedCustomerId('');
    notify('Venta suspendida. Podés recuperarla cuando quieras.', 'info');
  };

  const openCheckout = () => {
    if (cart.length === 0) return;
    if (!activeRegister) {
      notify('Configurá una caja antes de cobrar.', 'warning');
      return;
    }
    setPayments([{ method: 'Efectivo', amount: totals.total }]);
    setCheckoutOpen(true);
  };

  const paidSum = payments.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
  const changeAmount = Math.max(0, Number((paidSum - totals.total).toFixed(2)));
  const remaining = Math.max(0, Number((totals.total - paidSum).toFixed(2)));

  const handleFinalizeSale = async () => {
    if (!tenant || !activeRegister || !userProfile) return;
    if (paidSum < totals.total) {
      notify(`Falta cubrir ${formatARS(remaining)} para finalizar la venta.`, 'warning');
      return;
    }
    const usesCredit = payments.some((p) => p.method === 'Cuenta corriente' && p.amount > 0);
    if (usesCredit && !selectedCustomer) {
      notify('Seleccioná un cliente para registrar venta en Cuenta corriente.', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const sale = await completeSaleTransaction({
        tenantId: tenant.id,
        register: activeRegister,
        sellerUid: userProfile.uid,
        sellerName: userProfile.displayName,
        customer: selectedCustomer,
        items: cart,
        subtotal: totals.subtotal,
        generalDiscountPercent: generalDiscount,
        discountAmount: totals.discountAmount,
        total: totals.total,
        payments: payments.filter((p) => p.amount > 0),
        paidAmount: paidSum,
        changeAmount,
        fiscalType: 'internal_ticket',
      });
      setCompletedSale(sale);
      setCheckoutOpen(false);
      setMobileCartOpen(false);
      setCart([]);
      setGeneralDiscount(0);
      setSelectedCustomerId('');
      // Refresh local product stock cache
      const refreshed = await fetchProducts(tenant.id, 300);
      setProducts(refreshed.filter((x) => x.active));
      notify(`Venta ${sale.saleNumber} registrada correctamente.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error registrando venta.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickAddCustomer = async () => {
    if (!tenant || !quickCustName.trim()) return;
    const now = new Date().toISOString();
    const cust: Customer = {
      id: makeId('cust'),
      tenantId: tenant.id,
      firstName: quickCustName.trim(),
      phone: quickCustPhone.trim(),
      whatsapp: quickCustPhone.trim(),
      creditLimit: 100000,
      currentDebt: 0,
      creditBalance: 0,
      totalPurchases: 0,
      createdAt: now,
      updatedAt: now,
    };
    await saveCustomer(tenant.id, cust);
    setCustomers((prev) => [cust, ...prev]);
    setSelectedCustomerId(cust.id);
    setQuickCustName('');
    setQuickCustPhone('');
    setQuickCustOpen(false);
    notify('Cliente agregado y seleccionado.', 'success');
  };

  const CartPanelContent = (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <ShoppingCart className="w-4 h-4 text-blue-700 dark:text-blue-400" />
            Ticket ({cart.length})
          </h2>
          <div className="flex items-center gap-1">
            {suspendedSales.length > 0 && (
              <button onClick={() => setSuspendedOpen(true)} className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 cursor-pointer">
                <PlayCircle className="w-3.5 h-3.5" />
                {suspendedSales.length}
              </button>
            )}
            <button onClick={suspendCurrent} disabled={cart.length === 0} title="Suspender venta" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer">
              <PauseCircle className="w-4 h-4" />
            </button>
            {mobileCartOpen && (
              <button onClick={() => setMobileCartOpen(false)} className="md:hidden p-1.5 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Customer selector */}
        <div className="flex gap-1.5">
          <div className="relative flex-1">
            <User className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <select
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              className="w-full h-9 pl-8 pr-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            >
              <option value="">Consumidor Final</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.firstName} {c.lastName || ''} {c.currentDebt > 0 ? `(Deuda ${formatARS(c.currentDebt)})` : ''}
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={() => setQuickCustOpen(true)}
            title="Alta rápida cliente"
            className="h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
          >
            +
          </button>
        </div>
        {selectedCustomer && selectedCustomer.currentDebt > 0 && (
          <div className="text-[11px] font-medium text-amber-700 dark:text-amber-400 tabular-nums">
            Deuda pendiente: {formatARS(selectedCustomer.currentDebt)} · Límite: {formatARS(selectedCustomer.creditLimit)}
          </div>
        )}
      </div>

      {/* Cart Items */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 px-4">
        {cart.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            Tocá un producto o escaneá un código de barras para comenzar.
          </div>
        ) : (
          cart.map((item) => (
            <div key={item.productId} className="py-3 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-medium leading-snug">{item.name}</div>
                  <div className="text-[11px] font-mono text-slate-500">
                    {formatARS(item.unitPrice)} / {item.unit}
                    {item.primaryLocationCode ? ` · ${item.primaryLocationCode}` : ''}
                  </div>
                </div>
                <button onClick={() => removeItem(item.productId)} className="text-slate-400 hover:text-red-600 p-1 cursor-pointer">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => updateCartItem(item.productId, { quantity: Math.max(0.5, Number((item.quantity - 1).toFixed(3))) })}
                    className="w-8 h-8 rounded-lg border border-slate-300 dark:border-slate-700 flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    step="any"
                    value={item.quantity}
                    onChange={(e) => updateCartItem(item.productId, { quantity: Number(e.target.value) })}
                    className="w-16 h-8 text-center rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono text-xs tabular-nums"
                  />
                  <button
                    onClick={() => updateCartItem(item.productId, { quantity: Number((item.quantity + 1).toFixed(3)) })}
                    className="w-8 h-8 rounded-lg border border-slate-300 dark:border-slate-700 flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={item.discountPercent}
                    onChange={(e) => updateCartItem(item.productId, { discountPercent: Number(e.target.value) })}
                    title="Descuento %"
                    className="w-12 h-8 text-center rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono text-[11px] tabular-nums"
                  />
                  <span className="font-mono text-sm font-bold tabular-nums min-w-[72px] text-right">
                    {formatARS(item.subtotal)}
                  </span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Totals & Checkout CTA */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 space-y-3">
        <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
          <span>Descuento general (%)</span>
          <input
            type="number"
            min={0}
            max={100}
            value={generalDiscount}
            onChange={(e) => setGeneralDiscount(Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
            className="w-16 h-7 text-right px-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono tabular-nums"
          />
        </div>
        <div className="flex items-baseline justify-between">
          <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Total a cobrar</span>
          <span className="font-display text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {formatARS(totals.total)}
          </span>
        </div>
        <button
          onClick={openCheckout}
          disabled={cart.length === 0}
          className="w-full h-12 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-40 text-white font-semibold text-sm cursor-pointer"
        >
          Cobrar venta
        </button>
      </div>
    </div>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:h-[calc(100vh-8rem)]">
      {/* Left: Catalog Search & Grid */}
      <div className="lg:col-span-8 flex flex-col gap-3 min-h-0">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              ref={searchRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleBarcodeEnter}
              placeholder="Escaneá barras o buscá por nombre, código o ubicación (ej: C1)..."
              className="w-full h-12 pl-10 pr-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <select
            value={activeRegister?.id || ''}
            onChange={(e) => setActiveRegisterId(e.target.value)}
            className="h-12 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
          >
            {registers.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.status === 'open' ? 'Abierta' : 'Cerrada'})
              </option>
            ))}
          </select>
          {priceLists.length > 0 && (
            <select
              value={selectedListId}
              onChange={(e) => setSelectedListId(e.target.value)}
              className="h-12 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
            >
              <option value="base">Lista Base</option>
              {priceLists.map((pl) => (
                <option key={pl.id} value={pl.id}>{pl.name} ({pl.adjustmentPercent >= 0 ? `+${pl.adjustmentPercent}` : pl.adjustmentPercent}%)</option>
              ))}
            </select>
          )}
        </div>

        <div className="flex-1 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5 content-start pb-20 lg:pb-2">
          {filteredProducts.map((p) => (
            <button
              key={p.id}
              onClick={() => addToCart(p)}
              className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 active:scale-[0.98] transition text-left flex flex-col justify-between gap-2 min-h-[112px] cursor-pointer"
            >
              <div>
                <div className="text-sm font-semibold leading-snug text-slate-900 dark:text-white line-clamp-2">
                  {p.name}
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-[11px] font-mono">
                  {p.primaryLocationCode ? (
                    <span className="text-amber-700 dark:text-amber-400 font-bold inline-flex items-center gap-0.5">
                      <MapPin className="w-3 h-3" />
                      {p.primaryLocationCode}
                    </span>
                  ) : (
                    <span className="text-slate-400">{p.internalCode}</span>
                  )}
                </div>
              </div>
              <div className="flex items-end justify-between gap-1">
                <span className="font-mono font-bold text-base tabular-nums text-blue-700 dark:text-blue-400">
                  {formatARS(computeUnitPrice(p))}
                </span>
                <span className="text-[11px] font-mono tabular-nums text-slate-500">
                  {p.itemType === 'service' ? 'SRV' : `${formatQty(p.stock)} ${p.unit}`}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Right: Desktop Cart */}
      <div className="hidden lg:flex lg:col-span-4 flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        {CartPanelContent}
      </div>

      {/* Mobile Floating Cart Trigger */}
      <div className="lg:hidden fixed bottom-[4.5rem] left-3 right-3 z-30">
        <button
          onClick={() => setMobileCartOpen(true)}
          className="w-full h-12 px-4 rounded-xl bg-blue-700 text-white shadow-lg flex items-center justify-between text-sm font-semibold cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <ShoppingCart className="w-4 h-4" />
            Ver ticket ({cart.length})
          </span>
          <span className="font-mono tabular-nums text-base">{formatARS(totals.total)}</span>
        </button>
      </div>

      {/* Mobile Cart Sheet */}
      {mobileCartOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/50 flex flex-col justify-end">
          <div className="bg-white dark:bg-slate-900 rounded-t-3xl h-[82vh] overflow-hidden">
            {CartPanelContent}
          </div>
        </div>
      )}

      {/* Checkout Split Payment Modal */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Finalizar cobro</h3>
              <button onClick={() => setCheckoutOpen(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 flex items-baseline justify-between">
              <span className="text-sm text-slate-500">Total venta</span>
              <span className="font-display text-3xl font-extrabold tabular-nums">{formatARS(totals.total)}</span>
            </div>

            <div className="space-y-2">
              {payments.map((pay, idx) => (
                <div key={idx} className="flex gap-2">
                  <select
                    value={pay.method}
                    onChange={(e) => setPayments((prev) => prev.map((x, i) => (i === idx ? { ...x, method: e.target.value } : x)))}
                    className="flex-1 h-10 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  >
                    {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                  <input
                    type="number"
                    step="any"
                    value={pay.amount}
                    onChange={(e) => setPayments((prev) => prev.map((x, i) => (i === idx ? { ...x, amount: Number(e.target.value) } : x)))}
                    className="w-32 h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono text-sm tabular-nums text-right"
                  />
                  {payments.length > 1 && (
                    <button onClick={() => setPayments((prev) => prev.filter((_, i) => i !== idx))} className="px-2 text-red-500 cursor-pointer"><X className="w-4 h-4" /></button>
                  )}
                </div>
              ))}
              <button
                onClick={() => setPayments((prev) => [...prev, { method: 'Transferencia', amount: remaining }])}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                + Dividir en otro medio de pago (pago mixto)
              </button>
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-sm flex justify-between tabular-nums">
              <span className="text-slate-500">{remaining > 0 ? 'Resta pagar' : 'Vuelto a entregar'}</span>
              <span className={`font-mono font-bold text-lg ${remaining > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                {formatARS(remaining > 0 ? remaining : changeAmount)}
              </span>
            </div>

            <button
              onClick={handleFinalizeSale}
              disabled={submitting || remaining > 0}
              className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-semibold text-sm cursor-pointer"
            >
              {submitting ? 'Registrando...' : 'Confirmar venta'}
            </button>
          </div>
        </div>
      )}

      {/* Printable Internal Ticket Modal */}
      {completedSale && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-sm w-full p-6 space-y-4">
            <div className="print-area bg-white text-slate-900 font-mono text-xs p-4 border border-dashed border-slate-400 rounded-lg space-y-2">
              <div className="text-center space-y-0.5">
                <div className="font-bold text-sm">{tenant?.name}</div>
                {tenant?.cuit && <div>CUIT: {tenant.cuit}</div>}
                {tenant?.address && <div>{tenant.address}</div>}
                <div className="pt-1 border-t border-dashed border-slate-400 font-bold">
                  TICKET INTERNO (No válido como factura fiscal)
                </div>
                <div>{completedSale.saleNumber} · {formatDateTime(completedSale.createdAt)}</div>
                <div>Caja: {completedSale.registerName}</div>
              </div>
              <div className="border-t border-dashed border-slate-400 pt-2 space-y-1">
                {completedSale.items.map((i, idx) => (
                  <div key={idx} className="flex justify-between gap-2">
                    <span className="truncate">{formatQty(i.quantity)} x {i.name}</span>
                    <span className="tabular-nums shrink-0">{formatARS(i.subtotal)}</span>
                  </div>
                ))}
              </div>
              <div className="border-t border-dashed border-slate-400 pt-2 space-y-1">
                <div className="flex justify-between font-bold text-sm">
                  <span>TOTAL</span>
                  <span className="tabular-nums">{formatARS(completedSale.total)}</span>
                </div>
                {completedSale.payments.map((p, idx) => (
                  <div key={idx} className="flex justify-between">
                    <span>{p.method}</span>
                    <span className="tabular-nums">{formatARS(p.amount)}</span>
                  </div>
                ))}
                {completedSale.changeAmount > 0 && (
                  <div className="flex justify-between">
                    <span>Vuelto</span>
                    <span className="tabular-nums">{formatARS(completedSale.changeAmount)}</span>
                  </div>
                )}
              </div>
              <div className="text-center pt-2 border-t border-dashed border-slate-400 text-[11px]">
                {tenant?.ticketFooter || '¡Gracias por su compra!'}
              </div>
            </div>
            <div className="flex gap-2 no-print">
              <button onClick={() => setCompletedSale(null)} className="flex-1 h-10 rounded-lg border border-slate-300 dark:border-slate-700 text-sm cursor-pointer">Nueva venta</button>
              <button onClick={() => window.print()} className="flex-1 h-10 rounded-lg bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer">
                <Printer className="w-4 h-4" />
                Imprimir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Suspended Sales Drawer */}
      {suspendedOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-5 space-y-3 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold">Ventas suspendidas</h3>
              <button onClick={() => setSuspendedOpen(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            {suspendedSales.map((s) => (
              <div key={s.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 text-sm">
                <div>
                  <div className="font-medium">{s.label}</div>
                  <div className="text-xs text-slate-500">{s.items.length} artículos</div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setCart(s.items);
                      setGeneralDiscount(s.generalDiscountPercent);
                      if (s.customerId) setSelectedCustomerId(s.customerId);
                      removeSuspendedSale(s.id);
                      setSuspendedOpen(false);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-blue-700 text-white text-xs cursor-pointer"
                  >
                    Recuperar
                  </button>
                  <button onClick={() => removeSuspendedSale(s.id)} className="px-2 text-red-500 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick Customer Modal */}
      {quickCustOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-5 space-y-3 border border-slate-200 dark:border-slate-800">
            <h3 className="font-display font-bold">Alta rápida de cliente</h3>
            <input value={quickCustName} onChange={(e) => setQuickCustName(e.target.value)} placeholder="Nombre completo" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
            <input value={quickCustPhone} onChange={(e) => setQuickCustPhone(e.target.value)} placeholder="Teléfono / WhatsApp" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
            <div className="flex justify-end gap-2">
              <button onClick={() => setQuickCustOpen(false)} className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer">Cancelar</button>
              <button onClick={handleQuickAddCustomer} className="px-4 py-2 text-xs rounded-lg bg-blue-700 text-white font-semibold cursor-pointer">Guardar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
