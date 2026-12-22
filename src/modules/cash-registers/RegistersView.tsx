import React, { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Lock,
  LockOpen,
  Monitor,
  Plus,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  addCashMovement,
  closeCashSession,
  fetchCashRegisters,
  fetchCashSessions,
  openCashSession,
  saveCashRegister,
} from '../../services/firestoreService';
import { useAppStore } from '../../stores/useAppStore';
import { CashMovement, CashRegister, CashSession } from '../../types';
import { formatARS, formatDateTime, makeId } from '../../utils/format';

export function RegistersView() {
  const tenant = useAppStore((s) => s.tenant);
  const userProfile = useAppStore((s) => s.userProfile);
  const setActiveView = useAppStore((s) => s.setActiveView);
  const setActiveRegisterId = useAppStore((s) => s.setActiveRegisterId);
  const notify = useAppStore((s) => s.notify);

  const [registers, setRegisters] = useState<CashRegister[]>([]);
  const [sessions, setSessions] = useState<CashSession[]>([]);
  const [pinConfigured, setPinConfigured] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [adminPin, setAdminPin] = useState('');
  const [setupPinMode, setSetupPinMode] = useState(false);

  const [openModalReg, setOpenModalReg] = useState<CashRegister | null>(null);
  const [initialCash, setInitialCash] = useState(0);

  const [movModalSess, setMovModalSess] = useState<CashSession | null>(null);
  const [movType, setMovType] = useState<CashMovement['type']>('income');
  const [movAmount, setMovAmount] = useState(0);
  const [movDesc, setMovDesc] = useState('');

  const [closeModalSess, setCloseModalSess] = useState<CashSession | null>(null);
  const [declaredCash, setDeclaredCash] = useState(0);
  const [closeNotes, setCloseNotes] = useState('');

  const load = async () => {
    if (!tenant) return;
    const [r, s] = await Promise.all([
      fetchCashRegisters(tenant.id),
      fetchCashSessions(tenant.id, 40),
    ]);
    setRegisters(r);
    setSessions(s);
    try {
      const res = await fetch(`/api/registers/pin-status?tenantId=${encodeURIComponent(tenant.id)}`);
      if (res.ok) {
        const data = (await res.json()) as { configured: boolean };
        setPinConfigured(data.configured);
      }
    } catch {
      // ignore offline pin status check
    }
  };

  useEffect(() => {
    load();
  }, [tenant?.id]);

  const handleCreateRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenant || !newName.trim()) return;
    try {
      if (setupPinMode) {
        const setupRes = await fetch('/api/registers/setup-pin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tenantId: tenant.id, pin: adminPin }),
        });
        const setupData = await setupRes.json();
        if (!setupRes.ok) {
          notify(setupData.error || 'No se pudo configurar la clave.', 'error');
          return;
        }
        setPinConfigured(true);
        setSetupPinMode(false);
        notify('Clave maestra guardada de forma segura en el servidor.', 'success');
      } else {
        const verifyRes = await fetch('/api/registers/verify-pin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tenantId: tenant.id, pin: adminPin }),
        });
        const verifyData = await verifyRes.json();
        if (verifyRes.status === 428) {
          setSetupPinMode(true);
          notify('Definí por primera vez tu clave maestra de administrador.', 'info');
          return;
        }
        if (!verifyRes.ok || !verifyData.authorized) {
          notify(verifyData.error || 'Clave de administrador incorrecta.', 'error');
          return;
        }
      }

      const reg: CashRegister = {
        id: makeId('caja'),
        tenantId: tenant.id,
        name: newName.trim(),
        branchId: 'branch-main',
        branchName: 'Casa Central',
        active: true,
        status: 'closed',
        currentBalance: 0,
        welcomeMessage: `Bienvenidos a ${tenant.name}`,
        createdAt: new Date().toISOString(),
      };
      await saveCashRegister(tenant.id, reg);
      notify(`Caja "${reg.name}" creada y autorizada.`, 'success');
      setCreateOpen(false);
      setNewName('');
      setAdminPin('');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error creando caja.', 'error');
    }
  };

  const handleOpenShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenant || !userProfile || !openModalReg) return;
    try {
      await openCashSession({
        tenantId: tenant.id,
        register: openModalReg,
        initialCash,
        userUid: userProfile.uid,
        userName: userProfile.displayName,
      });
      notify(`Caja ${openModalReg.name} abierta.`, 'success');
      setOpenModalReg(null);
      setInitialCash(0);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error abriendo caja.', 'error');
    }
  };

  const handleMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenant || !userProfile || !movModalSess || movAmount <= 0) return;
    try {
      await addCashMovement({
        tenantId: tenant.id,
        registerId: movModalSess.registerId,
        sessionId: movModalSess.id,
        type: movType,
        amount: movAmount,
        description: movDesc || 'Movimiento de caja',
        userUid: userProfile.uid,
        userName: userProfile.displayName,
      });
      notify('Movimiento registrado en caja.', 'success');
      setMovModalSess(null);
      setMovAmount(0);
      setMovDesc('');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error registrando movimiento.', 'error');
    }
  };

  const handleCloseShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenant || !userProfile || !closeModalSess) return;
    try {
      const closed = await closeCashSession({
        tenantId: tenant.id,
        session: closeModalSess,
        declaredCash,
        notes: closeNotes,
        userUid: userProfile.uid,
        userName: userProfile.displayName,
      });
      notify(`Caja cerrada. Diferencia: ${formatARS(closed.difference || 0)}`, 'success');
      setCloseModalSess(null);
      setCloseNotes('');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error cerrando caja.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Cajas, apertura y arqueos
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Cada caja trabaja de forma independiente. Crear nuevas cajas requiere clave de administrador verificada en servidor.
          </p>
        </div>
        <button
          onClick={() => {
            setSetupPinMode(!pinConfigured);
            setCreateOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer self-start"
        >
          <Plus className="w-4 h-4" />
          Nueva caja (requiere clave)
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {registers.map((r) => {
          const activeSession = sessions.find((s) => s.id === r.activeSessionId && s.status === 'open');
          return (
            <div key={r.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-bold">{r.name}</h3>
                  <div className={`text-xs font-medium ${r.status === 'open' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'}`}>
                    {r.status === 'open' ? `Abierta · ${r.assignedEmployeeName || 'Turno activo'}` : 'Cerrada'}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-slate-500">Efectivo esperado</div>
                  <div className="font-mono text-lg font-bold tabular-nums">{formatARS(activeSession?.expectedCash ?? r.currentBalance)}</div>
                </div>
              </div>

              {activeSession && (
                <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-100 dark:border-slate-800 tabular-nums">
                  <div>Ventas turno: <strong className="font-mono">{formatARS(activeSession.totalSales)}</strong></div>
                  <div>Efectivo: <strong className="font-mono">{formatARS(activeSession.totalCashSales)}</strong></div>
                  <div>Transf./MP: <strong className="font-mono">{formatARS(activeSession.totalTransferSales + activeSession.totalMpSales)}</strong></div>
                  <div>Tarjetas: <strong className="font-mono">{formatARS(activeSession.totalCardSales)}</strong></div>
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-2">
                {r.status === 'closed' ? (
                  <button
                    onClick={() => {
                      setOpenModalReg(r);
                      setInitialCash(0);
                    }}
                    className="flex-1 h-10 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <LockOpen className="w-3.5 h-3.5" />
                    Abrir caja
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => activeSession && setMovModalSess(activeSession)}
                      className="flex-1 h-10 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                    >
                      Ingreso / Egreso
                    </button>
                    <button
                      onClick={() => {
                        if (!activeSession) return;
                        setCloseModalSess(activeSession);
                        setDeclaredCash(activeSession.expectedCash);
                      }}
                      className="flex-1 h-10 rounded-lg bg-slate-900 dark:bg-amber-600 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      Cerrar / Arqueo
                    </button>
                  </>
                )}
                <button
                  onClick={() => {
                    setActiveRegisterId(r.id);
                    setActiveView('display');
                  }}
                  title="Abrir pantalla cliente"
                  className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs cursor-pointer"
                >
                  <Monitor className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Arqueos History */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 font-display font-semibold text-sm">
          Historial de aperturas y arqueos de caja
        </div>
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            <tr>
              <th className="py-3 px-4">Caja</th>
              <th className="py-3 px-4">Apertura</th>
              <th className="py-3 px-4">Responsable</th>
              <th className="py-3 px-4 text-right">Ventas</th>
              <th className="py-3 px-4 text-right">Esperado</th>
              <th className="py-3 px-4 text-right">Declarado</th>
              <th className="py-3 px-4 text-right">Diferencia</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {sessions.length === 0 ? (
              <tr><td colSpan={7} className="py-8 text-center text-slate-500">Sin sesiones de caja registradas todavía.</td></tr>
            ) : sessions.map((s) => (
              <tr key={s.id}>
                <td className="py-3 px-4 font-medium">{s.registerName}</td>
                <td className="py-3 px-4 font-mono text-xs tabular-nums">{formatDateTime(s.openedAt)}</td>
                <td className="py-3 px-4 text-xs">{s.openedByName}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{formatARS(s.totalSales)}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{formatARS(s.expectedCash)}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{s.status === 'closed' ? formatARS(s.declaredCash || 0) : 'Abierta'}</td>
                <td className={`py-3 px-4 text-right font-mono font-semibold tabular-nums ${(s.difference || 0) < 0 ? 'text-red-600' : (s.difference || 0) > 0 ? 'text-emerald-600' : ''}`}>
                  {s.status === 'closed' ? formatARS(s.difference || 0) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Create Register Modal (Server PIN verified) */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateRegister} className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 space-y-4 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-blue-700" />
                {setupPinMode ? 'Configurar clave maestra y crear caja' : 'Autorizar nueva caja'}
              </h3>
              <button type="button" onClick={() => setCreateOpen(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <p className="text-xs text-slate-500">
              {setupPinMode
                ? 'Es la primera vez que agregás una caja. Elegí una clave maestra de administrador (se cifra con scrypt en el servidor).'
                : 'Ingresá la clave maestra del administrador de la cuenta para habilitar esta caja.'}
            </p>
            <input required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nombre (ej: Caja 2 Depósito)" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
            <input required type="password" value={adminPin} onChange={(e) => setAdminPin(e.target.value)} placeholder={setupPinMode ? 'Crear clave maestra (4-24 caracteres)' : 'Clave de administrador'} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm cursor-pointer">Cancelar</button>
              <button type="submit" className="px-5 py-2 rounded-lg bg-blue-700 text-white text-sm font-semibold cursor-pointer">Autorizar y crear</button>
            </div>
          </form>
        </div>
      )}

      {/* Open Shift Modal */}
      {openModalReg && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleOpenShift} className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-6 space-y-4 border border-slate-200 dark:border-slate-800">
            <h3 className="font-display font-bold">Abrir {openModalReg.name}</h3>
            <div>
              <label className="text-xs text-slate-500">Dinero inicial en efectivo (ARS)</label>
              <input type="number" step="any" min={0} required value={initialCash} onChange={(e) => setInitialCash(Number(e.target.value))} className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono text-lg tabular-nums" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setOpenModalReg(null)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm cursor-pointer">Cancelar</button>
              <button type="submit" className="px-5 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold cursor-pointer">Abrir turno</button>
            </div>
          </form>
        </div>
      )}

      {/* Cash Movement Modal */}
      {movModalSess && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleMovement} className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-6 space-y-4 border border-slate-200 dark:border-slate-800">
            <h3 className="font-display font-bold">Movimiento en {movModalSess.registerName}</h3>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setMovType('income')} className={`py-2 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer ${movType === 'income' ? 'bg-emerald-50 border-emerald-500 text-emerald-700' : 'border-slate-300 dark:border-slate-700'}`}>
                <ArrowDownLeft className="w-3.5 h-3.5" /> Ingreso
              </button>
              <button type="button" onClick={() => setMovType('expense')} className={`py-2 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer ${movType === 'expense' ? 'bg-red-50 border-red-500 text-red-700' : 'border-slate-300 dark:border-slate-700'}`}>
                <ArrowUpRight className="w-3.5 h-3.5" /> Gasto / Retiro
              </button>
            </div>
            <input type="number" step="any" min={1} required value={movAmount} onChange={(e) => setMovAmount(Number(e.target.value))} placeholder="Monto ARS" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono tabular-nums" />
            <input required value={movDesc} onChange={(e) => setMovDesc(e.target.value)} placeholder="Motivo (ej: Pago flete / cambio chico)" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setMovModalSess(null)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm cursor-pointer">Cancelar</button>
              <button type="submit" className="px-5 py-2 rounded-lg bg-blue-700 text-white text-sm font-semibold cursor-pointer">Registrar</button>
            </div>
          </form>
        </div>
      )}

      {/* Close Shift / Arqueo Modal */}
      {closeModalSess && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleCloseShift} className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 space-y-4 border border-slate-200 dark:border-slate-800">
            <h3 className="font-display font-bold">Arqueo y cierre: {closeModalSess.registerName}</h3>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 text-xs space-y-1 tabular-nums">
              <div className="flex justify-between"><span>Inicial:</span><span className="font-mono">{formatARS(closeModalSess.initialCash)}</span></div>
              <div className="flex justify-between"><span>Ventas efectivo:</span><span className="font-mono">{formatARS(closeModalSess.totalCashSales)}</span></div>
              <div className="flex justify-between"><span>Ingresos / Egresos:</span><span className="font-mono">+{formatARS(closeModalSess.totalIncome)} / -{formatARS(closeModalSess.totalExpense)}</span></div>
              <div className="flex justify-between font-bold text-sm pt-1 border-t border-slate-200 dark:border-slate-800"><span>Efectivo esperado:</span><span className="font-mono">{formatARS(closeModalSess.expectedCash)}</span></div>
            </div>
            <div>
              <label className="text-xs text-slate-500">Efectivo contado / declarado</label>
              <input type="number" step="any" min={0} required value={declaredCash} onChange={(e) => setDeclaredCash(Number(e.target.value))} className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono text-lg tabular-nums" />
              <div className="mt-1 text-xs font-mono tabular-nums">
                Diferencia: <strong className={declaredCash - closeModalSess.expectedCash < 0 ? 'text-red-600' : 'text-emerald-600'}>{formatARS(declaredCash - closeModalSess.expectedCash)}</strong>
              </div>
            </div>
            <input value={closeNotes} onChange={(e) => setCloseNotes(e.target.value)} placeholder="Observaciones del cierre" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCloseModalSess(null)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm cursor-pointer">Cancelar</button>
              <button type="submit" className="px-5 py-2 rounded-lg bg-slate-900 dark:bg-blue-700 text-white text-sm font-semibold cursor-pointer">Confirmar cierre</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
