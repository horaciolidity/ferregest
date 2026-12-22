import React, { useEffect, useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { MapPin, Plus, Printer, Search, Trash2, X } from 'lucide-react';
import {
  deleteLocation,
  fetchLocations,
  fetchProducts,
  saveLocation,
} from '../../services/firestoreService';
import { useAppStore } from '../../stores/useAppStore';
import { LocationType, PhysicalLocation, Product } from '../../types';
import { formatARS, formatQty, LOCATION_TYPES, makeId } from '../../utils/format';

export function LocationsView() {
  const tenant = useAppStore((s) => s.tenant);
  const notify = useAppStore((s) => s.notify);

  const [locations, setLocations] = useState<PhysicalLocation[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [searchCode, setSearchCode] = useState('');
  const [selectedLoc, setSelectedLoc] = useState<PhysicalLocation | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
  const [formOpen, setFormOpen] = useState(false);
  const [printLoc, setPrintLoc] = useState<PhysicalLocation | null>(null);

  const [draft, setDraft] = useState<Partial<PhysicalLocation>>({
    code: '',
    label: '',
    type: 'cajon',
    zone: 'Mostrador',
    aisle: '',
    shelf: '',
    drawer: '',
    colorTag: '#D97706',
    notes: '',
  });

  const load = async () => {
    if (!tenant) return;
    const [l, p] = await Promise.all([fetchLocations(tenant.id), fetchProducts(tenant.id, 300)]);
    setLocations(l);
    setProducts(p);
  };

  useEffect(() => {
    load();
  }, [tenant?.id]);

  const productsByCode = useMemo(() => {
    const map = new Map<string, Product[]>();
    for (const p of products) {
      const codes = new Set<string>();
      if (p.primaryLocationCode) codes.add(p.primaryLocationCode.toUpperCase());
      if (p.warehouseLocationCode) codes.add(p.warehouseLocationCode.toUpperCase());
      (p.secondaryLocationCodes || []).forEach((c) => codes.add(c.toUpperCase()));
      codes.forEach((code) => {
        const list = map.get(code) || [];
        list.push(p);
        map.set(code, list);
      });
    }
    return map;
  }, [products]);

  const filteredLocations = useMemo(() => {
    const q = searchCode.trim().toLowerCase();
    if (!q) return locations;
    return locations.filter(
      (l) =>
        l.code.toLowerCase().includes(q) ||
        l.label.toLowerCase().includes(q) ||
        (l.zone || '').toLowerCase().includes(q)
    );
  }, [locations, searchCode]);

  // Direct reverse lookup: search products matching exact or partial location code (e.g. C1)
  const matchingProducts = useMemo(() => {
    const q = searchCode.trim().toUpperCase();
    if (!q) return [];
    return products.filter(
      (p) =>
        (p.primaryLocationCode || '').toUpperCase().includes(q) ||
        (p.warehouseLocationCode || '').toUpperCase().includes(q) ||
        (p.secondaryLocationCodes || []).some((c) => c.toUpperCase().includes(q))
    );
  }, [products, searchCode]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenant || !draft.code?.trim() || !draft.label?.trim()) return;
    const loc: PhysicalLocation = {
      id: draft.id || makeId('loc'),
      tenantId: tenant.id,
      code: draft.code.trim().toUpperCase(),
      label: draft.label.trim(),
      type: (draft.type as LocationType) || 'cajon',
      zone: draft.zone || 'General',
      aisle: draft.aisle || '',
      shelf: draft.shelf || '',
      drawer: draft.drawer || '',
      colorTag: draft.colorTag || '#D97706',
      notes: draft.notes || '',
      createdAt: draft.createdAt || new Date().toISOString(),
    };
    try {
      await saveLocation(tenant.id, loc);
      notify(`Ubicación ${loc.code} guardada.`, 'success');
      setFormOpen(false);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error guardando ubicación.', 'error');
    }
  };

  const handleDelete = async (l: PhysicalLocation) => {
    if (!tenant) return;
    try {
      await deleteLocation(tenant.id, l.id);
      notify(`Ubicación ${l.code} eliminada.`, 'info');
      if (selectedLoc?.id === l.id) setSelectedLoc(null);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error eliminando ubicación.', 'error');
    }
  };

  const zones = useMemo(() => {
    const map = new Map<string, PhysicalLocation[]>();
    for (const l of locations) {
      const z = l.zone || 'General';
      const arr = map.get(z) || [];
      arr.push(l);
      map.set(z, arr);
    }
    return [...map.entries()];
  }, [locations]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <MapPin className="w-6 h-6 text-amber-600 dark:text-amber-400" />
            Ubicaciones físicas
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Cajones, estanterías, pasillos y depósitos con identificador libre (ej: C1, A-01, ESTANTE-4).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex bg-slate-200/70 dark:bg-slate-900 p-1 rounded-lg">
            <button onClick={() => setViewMode('grid')} className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${viewMode === 'grid' ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-500'}`}>Lista</button>
            <button onClick={() => setViewMode('map')} className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${viewMode === 'map' ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-500'}`}>Mapa visual</button>
          </div>
          <button
            onClick={() => {
              setDraft({ code: '', label: '', type: 'cajon', zone: 'Mostrador', colorTag: '#D97706' });
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nueva ubicación
          </button>
        </div>
      </div>

      {/* Prominent Reverse Location Search */}
      <div className="relative">
        <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-amber-600" />
        <input
          value={searchCode}
          onChange={(e) => setSearchCode(e.target.value)}
          placeholder="Buscar por código de ubicación (ej: C1, A-01, ESTANTE-4) para ver todos sus productos..."
          className="w-full h-12 pl-12 pr-4 rounded-xl border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
        />
      </div>

      {searchCode.trim() && (
        <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 space-y-2">
          <div className="text-xs font-semibold text-amber-800 dark:text-amber-300">
            Productos encontrados en "{searchCode.toUpperCase()}" ({matchingProducts.length})
          </div>
          {matchingProducts.length === 0 ? (
            <p className="text-xs text-slate-600 dark:text-slate-400">No hay productos asignados a ese código todavía.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {matchingProducts.map((p) => (
                <div key={p.id} className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/60 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{p.name}</div>
                    <div className="font-mono text-amber-700 dark:text-amber-400 font-bold">
                      {p.primaryLocationCode}
                      {p.warehouseLocationCode ? ` · Dep: ${p.warehouseLocationCode}` : ''}
                    </div>
                  </div>
                  <div className="text-right shrink-0 font-mono tabular-nums">
                    <div className="font-semibold">{formatARS(p.salePrice)}</div>
                    <div className="text-slate-500">{formatQty(p.stock)} {p.unit}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredLocations.map((l) => {
            const items = productsByCode.get(l.code.toUpperCase()) || [];
            return (
              <div
                key={l.id}
                onClick={() => setSelectedLoc(l)}
                className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-amber-400 dark:hover:border-amber-600 transition-colors cursor-pointer space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-2xl font-bold text-amber-700 dark:text-amber-400 leading-none">
                      {l.code}
                    </div>
                    <div className="mt-1 font-medium text-sm text-slate-900 dark:text-white">{l.label}</div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setPrintLoc(l);
                    }}
                    title="Imprimir etiqueta QR"
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                  </button>
                </div>
                <div className="text-xs text-slate-500 capitalize">
                  {l.type} · {l.zone || 'General'} · <span className="tabular-nums font-medium">{items.length} artículos</span>
                </div>
              </div>
            );
          })}
          {filteredLocations.length === 0 && (
            <div className="col-span-full py-12 text-center text-sm text-slate-500 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl">
              Creá tu primera ubicación (ej: C1, A-01, ESTANTE-4) para organizar toda tu ferretería.
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {zones.map(([zone, locs]) => (
            <div key={zone} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Sector: {zone}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                {locs.map((l) => {
                  const count = (productsByCode.get(l.code.toUpperCase()) || []).length;
                  return (
                    <button
                      key={l.id}
                      onClick={() => setSelectedLoc(l)}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:border-amber-500 text-center space-y-1 cursor-pointer"
                    >
                      <div className="font-mono text-xl font-bold text-amber-700 dark:text-amber-400">{l.code}</div>
                      <div className="text-[11px] text-slate-500 truncate">{l.label}</div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-400">{count} art.</div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Selected Location Detail Modal */}
      {selectedLoc && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-mono text-3xl font-bold text-amber-700 dark:text-amber-400">{selectedLoc.code}</div>
                <div className="font-semibold text-base">{selectedLoc.label}</div>
                <div className="text-xs text-slate-500 capitalize">{selectedLoc.type} · {selectedLoc.zone}</div>
              </div>
              <button onClick={() => setSelectedLoc(null)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-500">Artículos en esta ubicación</div>
              {(productsByCode.get(selectedLoc.code.toUpperCase()) || []).map((p) => (
                <div key={p.id} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 flex items-center justify-between text-sm">
                  <span>{p.name}</span>
                  <span className="font-mono tabular-nums text-xs">{formatQty(p.stock)} {p.unit} · {formatARS(p.salePrice)}</span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
              <button onClick={() => handleDelete(selectedLoc)} className="inline-flex items-center gap-1 text-xs text-red-600 cursor-pointer">
                <Trash2 className="w-3.5 h-3.5" />
                Eliminar ubicación
              </button>
              <button
                onClick={() => {
                  setPrintLoc(selectedLoc);
                  setSelectedLoc(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-700 text-white text-xs font-medium cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Imprimir etiqueta QR
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Location Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Nueva ubicación física</h2>
              <button type="button" onClick={() => setFormOpen(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-3 text-sm">
              <div>
                <label className="text-xs text-slate-500">Código libre * (ej: C1, A-01, ESTANTE-4)</label>
                <input required value={draft.code || ''} onChange={(e) => setDraft({ ...draft, code: e.target.value.toUpperCase() })} placeholder="C1" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono font-bold" />
              </div>
              <div>
                <label className="text-xs text-slate-500">Descripción *</label>
                <input required value={draft.label || ''} onChange={(e) => setDraft({ ...draft, label: e.target.value })} placeholder="Cajón tornillos madera" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-500">Tipo</label>
                  <select value={draft.type || 'cajon'} onChange={(e) => setDraft({ ...draft, type: e.target.value as LocationType })} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                    {LOCATION_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-slate-500">Sector / Zona</label>
                  <input value={draft.zone || ''} onChange={(e) => setDraft({ ...draft, zone: e.target.value })} placeholder="Mostrador / Depósito" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm cursor-pointer">Cancelar</button>
              <button type="submit" className="px-5 py-2 rounded-lg bg-blue-700 text-white text-sm font-semibold cursor-pointer">Guardar</button>
            </div>
          </form>
        </div>
      )}

      {/* Printable QR Label Modal */}
      {printLoc && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-sm w-full p-6 space-y-5">
            <div className="print-area p-6 border-2 border-dashed border-slate-400 rounded-xl bg-white text-slate-900 flex flex-col items-center text-center gap-3">
              <div className="text-xs font-medium uppercase tracking-wider text-slate-500">
                {tenant?.name || 'Ferretería'}
              </div>
              <div className="font-mono text-5xl font-extrabold tracking-tight">{printLoc.code}</div>
              <div className="text-sm font-semibold">{printLoc.label}</div>
              <QRCodeSVG value={`LOC:${printLoc.code}`} size={132} />
              <div className="font-mono text-[11px] text-slate-500">
                {printLoc.type.toUpperCase()} · {printLoc.zone || 'GENERAL'}
              </div>
            </div>
            <div className="flex gap-2 no-print">
              <button onClick={() => setPrintLoc(null)} className="flex-1 h-10 rounded-lg border border-slate-300 dark:border-slate-700 text-sm cursor-pointer">Cerrar</button>
              <button onClick={() => window.print()} className="flex-1 h-10 rounded-lg bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer">
                <Printer className="w-4 h-4" />
                Imprimir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
