import React, { useEffect, useState } from 'react';
import { Plus, Tags, X } from 'lucide-react';
import { fetchPriceLists, savePriceList } from '../../services/firestoreService';
import { useAppStore } from '../../stores/useAppStore';
import { PriceList } from '../../types';
import { makeId } from '../../utils/format';

export function PriceListsView() {
  const tenant = useAppStore((s) => s.tenant);
  const notify = useAppStore((s) => s.notify);

  const [lists, setLists] = useState<PriceList[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [adj, setAdj] = useState(-10);
  const [desc, setDesc] = useState('');

  const load = async () => {
    if (!tenant) return;
    setLists(await fetchPriceLists(tenant.id));
  };

  useEffect(() => {
    load();
  }, [tenant?.id]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenant || !name.trim()) return;
    await savePriceList(tenant.id, {
      id: makeId('pl'),
      tenantId: tenant.id,
      name: name.trim(),
      adjustmentPercent: adj,
      description: desc,
      active: true,
      createdAt: new Date().toISOString(),
    });
    notify('Lista de precios creada. Ya podés usarla en el POS.', 'success');
    setOpen(false);
    setName('');
    setDesc('');
    await load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <Tags className="w-6 h-6 text-blue-700 dark:text-blue-400" />
            Listas de precios
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Minorista, Mayorista, Profesional, Constructor o listas personalizadas.
          </p>
        </div>
        <button onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold cursor-pointer self-start">
          <Plus className="w-4 h-4" /> Nueva lista
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {lists.map((l) => (
          <div key={l.id} className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg">{l.name}</h3>
              <span className={`font-mono font-bold tabular-nums text-sm ${l.adjustmentPercent < 0 ? 'text-emerald-600' : l.adjustmentPercent > 0 ? 'text-amber-600' : 'text-slate-500'}`}>
                {l.adjustmentPercent > 0 ? `+${l.adjustmentPercent}%` : `${l.adjustmentPercent}%`}
              </span>
            </div>
            <p className="text-xs text-slate-500">{l.description || 'Ajuste aplicado sobre el precio base en el POS.'}</p>
          </div>
        ))}
        {lists.length === 0 && (
          <div className="col-span-full py-10 text-center text-sm text-slate-500 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl">
            Creá listas como Mayorista (-12%) o Constructor (-8%) para aplicarlas con un clic en caja.
          </div>
        )}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-6 space-y-3 border border-slate-200 dark:border-slate-800 text-sm">
            <div className="flex justify-between items-center">
              <h3 className="font-display font-bold">Nueva lista de precios</h3>
              <button type="button" onClick={() => setOpen(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej: Mayorista / Constructor" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
            <div>
              <label className="text-xs text-slate-500">Ajuste porcentual (ej: -12 para descuento, +15 para recargo)</label>
              <input type="number" step="any" value={adj} onChange={(e) => setAdj(Number(e.target.value))} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono tabular-nums" />
            </div>
            <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Descripción opcional" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer">Cancelar</button>
              <button type="submit" className="px-5 py-2 rounded-lg bg-blue-700 text-white font-semibold cursor-pointer">Guardar</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
