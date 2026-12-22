import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { Maximize2, Minimize2 } from 'lucide-react';
import { db } from '../../config/firebase';
import { fetchCashRegisters } from '../../services/firestoreService';
import { useAppStore } from '../../stores/useAppStore';
import { CashRegister } from '../../types';
import { formatARS, formatQty } from '../../utils/format';

const PROMO_BANNER = '/src/assets/images/display_promo_banner_1797902084656.jpg';

export function CustomerDisplayView() {
  const tenant = useAppStore((s) => s.tenant);
  const activeRegisterId = useAppStore((s) => s.activeRegisterId);
  const setActiveRegisterId = useAppStore((s) => s.setActiveRegisterId);

  const [registers, setRegisters] = useState<CashRegister[]>([]);
  const [liveRegister, setLiveRegister] = useState<CashRegister | null>(null);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    if (!tenant) return;
    fetchCashRegisters(tenant.id).then((regs) => {
      setRegisters(regs);
      if (!activeRegisterId && regs.length > 0) setActiveRegisterId(regs[0].id);
    });
  }, [tenant?.id]);

  // Real-time listener strictly scoped to the selected register document
  useEffect(() => {
    if (!tenant || !activeRegisterId) return;
    const unsub = onSnapshot(
      doc(db, 'tenants', tenant.id, 'cashRegisters', activeRegisterId),
      (snap) => {
        if (snap.exists()) setLiveRegister(snap.data() as CashRegister);
      },
      (err) => console.warn('Display listener error:', err)
    );
    return unsub;
  }, [tenant?.id, activeRegisterId]);

  const snap = liveRegister?.displaySnapshot;

  return (
    <div className={fullscreen ? 'fixed inset-0 z-[70] bg-slate-950 text-white p-8 flex flex-col' : 'space-y-4'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className={`font-display text-xl font-bold ${fullscreen ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
            Pantalla cliente — {liveRegister?.name || 'Seleccionar caja'}
          </h1>
          {!fullscreen && (
            <p className="text-xs text-slate-500">
              Sincronizada en tiempo real con el POS. Nunca muestra costos, ganancias ni datos administrativos.
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <select
            value={activeRegisterId || ''}
            onChange={(e) => setActiveRegisterId(e.target.value)}
            className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
          >
            {registers.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
          <button
            onClick={() => setFullscreen(!fullscreen)}
            className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg bg-blue-700 text-white text-xs font-medium cursor-pointer"
          >
            {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            {fullscreen ? 'Salir' : 'Pantalla completa'}
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-[520px] rounded-2xl overflow-hidden bg-slate-950 text-white border border-slate-800 relative flex flex-col">
        {!snap || snap.status === 'idle' || snap.items.length === 0 ? (
          <div className="relative flex-1 flex items-center">
            <img
              src={liveRegister?.promoBannerUrl || PROMO_BANNER}
              alt="Herramientas y ferretería profesional"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/75 to-transparent" />
            <div className="relative z-10 p-10 sm:p-14 max-w-xl space-y-4">
              <div className="text-amber-400 font-medium text-sm">
                {tenant?.name || 'Tu Ferretería'}
              </div>
              <h2 className="font-display text-4xl sm:text-5xl font-bold leading-tight [text-wrap:balance]">
                {liveRegister?.welcomeMessage || `Bienvenidos a ${tenant?.name || 'nuestra ferretería'}`}
              </h2>
              <p className="text-slate-300 text-lg">
                {liveRegister?.promoTitle || 'Todo para tu obra, taller y hogar.'}
              </p>
              <p className="text-slate-400 text-sm">
                {liveRegister?.promoSubtitle || 'Consultá precios por cantidad y cuentas corrientes en mostrador.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 h-full">
            <div className="lg:col-span-8 p-6 sm:p-8 space-y-4 overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div className="font-display text-2xl font-bold">{tenant?.name}</div>
                <span className="text-sm text-amber-400 font-medium">
                  {snap.status === 'paid' ? '¡Gracias por su compra!' : 'Detalle de su compra'}
                </span>
              </div>
              <div className="divide-y divide-slate-800">
                {snap.items.map((item, idx) => (
                  <div key={idx} className="py-3.5 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-lg font-medium">{item.name}</div>
                      <div className="text-xs text-slate-400 font-mono tabular-nums">
                        {formatQty(item.quantity)} {item.unit} × {formatARS(item.unitPrice)}
                        {item.discount > 0 ? ` · Desc. ${item.discount}%` : ''}
                      </div>
                    </div>
                    <div className="font-mono text-xl font-bold tabular-nums">{formatARS(item.subtotal)}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="lg:col-span-4 bg-slate-900 p-6 sm:p-8 flex flex-col justify-between border-t lg:border-t-0 lg:border-l border-slate-800">
              <div className="space-y-3 text-sm text-slate-300">
                <div className="flex justify-between tabular-nums">
                  <span>Subtotal</span>
                  <span className="font-mono">{formatARS(snap.subtotal)}</span>
                </div>
                {snap.discountTotal > 0 && (
                  <div className="flex justify-between text-emerald-400 tabular-nums">
                    <span>Descuento</span>
                    <span className="font-mono">-{formatARS(snap.discountTotal)}</span>
                  </div>
                )}
                {snap.paymentSummary && (
                  <div className="flex justify-between pt-2 border-t border-slate-800">
                    <span>Medio de pago</span>
                    <span className="font-medium text-white">{snap.paymentSummary}</span>
                  </div>
                )}
                {typeof snap.changeAmount === 'number' && snap.changeAmount > 0 && (
                  <div className="flex justify-between text-amber-400 tabular-nums">
                    <span>Su vuelto</span>
                    <span className="font-mono font-bold text-lg">{formatARS(snap.changeAmount)}</span>
                  </div>
                )}
              </div>
              <div className="pt-6 border-t border-slate-800">
                <div className="text-sm text-slate-400">Total a pagar</div>
                <div className="font-display text-5xl font-extrabold tabular-nums text-white mt-1">
                  {formatARS(snap.total)}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
