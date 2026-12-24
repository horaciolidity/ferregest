import React, { useEffect, useMemo, useState } from 'react';
import {
  Copy,
  Download,
  Edit3,
  MapPin,
  Percent,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  bulkUpdatePrices,
  deleteProduct,
  fetchLocations,
  fetchProducts,
  saveProduct,
} from '../../services/firestoreService';
import { useAppStore } from '../../stores/useAppStore';
import { PhysicalLocation, Product, UnitOfMeasure } from '../../types';
import {
  buildCsv,
  downloadFile,
  formatARS,
  formatQty,
  makeId,
  makeInternalCode,
  UNITS_OF_MEASURE,
} from '../../utils/format';

const PAGE_SIZE = 20;

export function ProductsView() {
  const tenant = useAppStore((s) => s.tenant);
  const globalSearch = useAppStore((s) => s.globalSearch);
  const notify = useAppStore((s) => s.notify);

  const [products, setProducts] = useState<Product[]>([]);
  const [locations, setLocations] = useState<PhysicalLocation[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState(globalSearch || '');
  const [typeFilter, setTypeFilter] = useState<'all' | 'product' | 'service'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState<Partial<Product> | null>(null);

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkPercent, setBulkPercent] = useState(10);
  const [bulkCategory, setBulkCategory] = useState('all');

  const load = async () => {
    if (!tenant) return;
    setLoading(true);
    try {
      const [p, l] = await Promise.all([fetchProducts(tenant.id, 300), fetchLocations(tenant.id)]);
      setProducts(p);
      setLocations(l);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error cargando artículos.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [tenant?.id]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => p.category && set.add(p.category));
    return [...set].sort();
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (typeFilter !== 'all' && p.itemType !== typeFilter) return false;
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.internalCode.toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.primaryLocationCode || '').toLowerCase().includes(q) ||
        (p.secondaryLocationCodes || []).some((c) => c.toLowerCase().includes(q)) ||
        (p.warehouseLocationCode || '').toLowerCase().includes(q)
      );
    });
  }, [products, search, typeFilter, categoryFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openNew = (itemType: 'product' | 'service' = 'product') => {
    setDraft({
      id: makeId(itemType === 'service' ? 'srv' : 'prod'),
      itemType,
      name: '',
      description: '',
      internalCode: makeInternalCode(itemType === 'service' ? 'SRV' : 'ART'),
      barcode: '',
      sku: '',
      category: itemType === 'service' ? 'Servicios' : 'General',
      brand: '',
      costPrice: 0,
      salePrice: 0,
      profitMargin: 40,
      taxRate: tenant?.taxRate ?? 21,
      stock: 0,
      minStock: 5,
      maxStock: 100,
      unit: 'Unidad',
      primaryLocationCode: '',
      secondaryLocationCodes: [],
      warehouseLocationCode: '',
      durationMinutes: 15,
      active: true,
    });
    setEditorOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenant || !draft?.name?.trim()) return;
    const now = new Date().toISOString();
    const cost = Number(draft.costPrice || 0);
    const sale = Number(draft.salePrice || 0);
    const margin = cost > 0 ? Math.round(((sale - cost) / cost) * 100) : 0;

    const record: Product = {
      id: draft.id || makeId('prod'),
      tenantId: tenant.id,
      itemType: draft.itemType || 'product',
      name: draft.name.trim(),
      description: draft.description || '',
      internalCode: draft.internalCode || makeInternalCode(),
      barcode: draft.barcode || '',
      sku: draft.sku || '',
      category: draft.category || 'General',
      subcategory: draft.subcategory || '',
      brand: draft.brand || '',
      costPrice: cost,
      salePrice: sale,
      profitMargin: margin,
      taxRate: Number(draft.taxRate ?? 21),
      stock: draft.itemType === 'service' ? 0 : Number(draft.stock || 0),
      minStock: Number(draft.minStock || 0),
      maxStock: Number(draft.maxStock || 0),
      unit: (draft.unit as UnitOfMeasure) || 'Unidad',
      ...(draft.baseUnit ? { baseUnit: draft.baseUnit } : {}),
      conversionFactor: Number(draft.conversionFactor || 1),
      primaryLocationCode: (draft.primaryLocationCode || '').trim().toUpperCase(),
      secondaryLocationCodes: draft.secondaryLocationCodes || [],
      warehouseLocationCode: (draft.warehouseLocationCode || '').trim().toUpperCase(),
      durationMinutes: Number(draft.durationMinutes || 0),
      active: draft.active !== false,
      createdAt: draft.createdAt || now,
      updatedAt: now,
    };

    try {
      await saveProduct(tenant.id, record);
      notify(record.itemType === 'service' ? 'Servicio guardado.' : 'Producto guardado.', 'success');
      setEditorOpen(false);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error guardando artículo.', 'error');
    }
  };

  const handleDuplicate = async (p: Product) => {
    if (!tenant) return;
    const copy: Product = {
      ...p,
      id: makeId('prod'),
      name: `${p.name} (copia)`,
      internalCode: makeInternalCode(p.itemType === 'service' ? 'SRV' : 'ART'),
      barcode: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await saveProduct(tenant.id, copy);
    notify('Artículo duplicado.', 'success');
    await load();
  };

  const handleDelete = async (p: Product) => {
    if (!tenant) return;
    try {
      await deleteProduct(tenant.id, p.id);
      notify('Artículo eliminado.', 'info');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sin permiso para eliminar.', 'error');
    }
  };

  const handleExportCsv = () => {
    const csv = buildCsv(
      ['tipo', 'nombre', 'codigo_interno', 'codigo_barras', 'categoria', 'marca', 'costo', 'precio_venta', 'stock', 'unidad', 'ubicacion_principal'],
      products.map((p) => [
        p.itemType,
        p.name,
        p.internalCode,
        p.barcode || '',
        p.category,
        p.brand || '',
        p.costPrice,
        p.salePrice,
        p.stock,
        p.unit,
        p.primaryLocationCode || '',
      ])
    );
    downloadFile(`catalogo-${tenant?.name || 'ferreteria'}.csv`, csv);
    notify('Catálogo exportado en CSV.', 'success');
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !tenant) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    let imported = 0;
    for (let i = 1; i < Math.min(lines.length, 51); i++) {
      const cols = lines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
      if (!cols[1]) continue;
      const now = new Date().toISOString();
      await saveProduct(tenant.id, {
        id: makeId('imp'),
        tenantId: tenant.id,
        itemType: cols[0] === 'service' ? 'service' : 'product',
        name: cols[1],
        internalCode: cols[2] || makeInternalCode(),
        barcode: cols[3] || '',
        category: cols[4] || 'General',
        brand: cols[5] || '',
        costPrice: Number(cols[6]) || 0,
        salePrice: Number(cols[7]) || 0,
        taxRate: tenant.taxRate ?? 21,
        stock: Number(cols[8]) || 0,
        minStock: 5,
        maxStock: 100,
        unit: (cols[9] as UnitOfMeasure) || 'Unidad',
        primaryLocationCode: (cols[10] || '').toUpperCase(),
        active: true,
        createdAt: now,
        updatedAt: now,
      });
      imported++;
    }
    notify(`Se importaron ${imported} artículos desde CSV.`, 'success');
    await load();
  };

  const bulkPreview = useMemo(() => {
    const target = products.filter((p) => bulkCategory === 'all' || p.category === bulkCategory);
    return target.map((p) => ({
      id: p.id,
      name: p.name,
      oldPrice: p.salePrice,
      newPrice: Math.round(p.salePrice * (1 + bulkPercent / 100)),
    }));
  }, [products, bulkCategory, bulkPercent]);

  const applyBulkUpdate = async () => {
    if (!tenant || bulkPreview.length === 0) return;
    try {
      await bulkUpdatePrices(
        tenant.id,
        bulkPreview.map((x) => ({ id: x.id, salePrice: x.newPrice }))
      );
      notify(`Actualización masiva aplicada a ${bulkPreview.length} artículos.`, 'success');
      setBulkOpen(false);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error actualizando precios.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Productos y servicios
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 tabular-nums">
            {filtered.length} artículos encontrados · Unidades decimales y ubicaciones físicas
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setBulkOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Percent className="w-3.5 h-3.5" />
            Actualización masiva
          </button>
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar CSV
          </button>
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Importar
            <input type="file" accept=".csv" onChange={handleImportCsv} className="hidden" />
          </label>
          <button
            onClick={() => openNew('service')}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            + Servicio
          </button>
          <button
            onClick={() => openNew('product')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nuevo producto
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar por nombre, código, barras o ubicación (ej: C1, A-01)..."
            className="w-full h-11 pl-9 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value as typeof typeFilter);
            setPage(1);
          }}
          className="h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
        >
          <option value="all">Productos y servicios</option>
          <option value="product">Solo productos</option>
          <option value="service">Solo servicios</option>
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
        >
          <option value="all">Todas las categorías</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {/* Table (Desktop) & Cards (Mobile) */}
      <div className="hidden md:block bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            <tr>
              <th className="py-3 px-4">Artículo</th>
              <th className="py-3 px-4">Ubicación</th>
              <th className="py-3 px-4 text-right">Costo</th>
              <th className="py-3 px-4 text-right">Venta</th>
              <th className="py-3 px-4 text-right">Stock</th>
              <th className="py-3 px-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {loading ? (
              <tr><td colSpan={6} className="py-10 text-center text-slate-500">Cargando catálogo...</td></tr>
            ) : paginated.length === 0 ? (
              <tr><td colSpan={6} className="py-10 text-center text-slate-500">Sin resultados. Agregá tu primer producto o servicio.</td></tr>
            ) : (
              paginated.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900 dark:text-white">{p.name}</div>
                    <div className="text-xs text-slate-500 font-mono">
                      {p.internalCode} · {p.category}{p.brand ? ` · ${p.brand}` : ''}{p.itemType === 'service' ? ' · Servicio' : ''}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    {p.primaryLocationCode ? (
                      <div className="font-mono font-bold text-sm text-amber-700 dark:text-amber-400 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        {p.primaryLocationCode}
                        {p.secondaryLocationCodes && p.secondaryLocationCodes.length > 0 && (
                          <span className="text-xs font-normal text-slate-500">
                            · {p.secondaryLocationCodes.join(', ')}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">Sin asignar</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-500">
                    {formatARS(p.costPrice)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                    {formatARS(p.salePrice)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {p.itemType === 'service' ? (
                      <span className="text-xs text-slate-400">No aplica</span>
                    ) : (
                      <span className={p.stock <= 0 ? 'text-red-600 font-semibold' : p.stock <= p.minStock ? 'text-amber-600 font-semibold' : ''}>
                        {formatQty(p.stock)} {p.unit}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button onClick={() => { setDraft({ ...p }); setEditorOpen(true); }} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer" title="Editar">
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDuplicate(p)} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer" title="Duplicar">
                        <Copy className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(p)} className="p-2 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer" title="Eliminar">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden space-y-2.5">
        {paginated.map((p) => (
          <div key={p.id} className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-slate-900 dark:text-white leading-snug">{p.name}</div>
                <div className="text-xs font-mono text-slate-500">{p.internalCode} · {p.category}</div>
              </div>
              <div className="font-mono font-bold text-base tabular-nums shrink-0">{formatARS(p.salePrice)}</div>
            </div>
            <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100 dark:border-slate-800">
              <span className="font-mono font-bold text-amber-700 dark:text-amber-400">
                {p.primaryLocationCode ? `Ubicación: ${p.primaryLocationCode}` : 'Sin ubicación'}
              </span>
              <span className="font-mono tabular-nums">
                {p.itemType === 'service' ? 'Servicio' : `${formatQty(p.stock)} ${p.unit}`}
              </span>
            </div>
            <div className="flex gap-2 pt-1">
              <button onClick={() => { setDraft({ ...p }); setEditorOpen(true); }} className="flex-1 h-10 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer">Editar</button>
              <button onClick={() => handleDuplicate(p)} className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs cursor-pointer">Duplicar</button>
            </div>
          </div>
        ))}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>Página {page} de {totalPages}</span>
          <div className="flex gap-2">
            <button disabled={page <= 1} onClick={() => setPage((x) => x - 1)} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40 cursor-pointer">Anterior</button>
            <button disabled={page >= totalPages} onClick={() => setPage((x) => x + 1)} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40 cursor-pointer">Siguiente</button>
          </div>
        </div>
      )}

      {/* Editor Modal */}
      {editorOpen && draft && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold">
                {draft.itemType === 'service' ? 'Configurar servicio' : 'Configurar producto'}
              </h2>
              <button type="button" onClick={() => setEditorOpen(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            <div className="flex gap-2">
              {(['product', 'service'] as const).map((t) => (
                <button
                  type="button"
                  key={t}
                  onClick={() => setDraft({ ...draft, itemType: t })}
                  className={`px-4 py-2 rounded-lg text-xs font-medium border cursor-pointer ${
                    draft.itemType === t ? 'bg-blue-700 text-white border-blue-700' : 'border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {t === 'product' ? 'Producto físico' : 'Servicio (sin stock)'}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="sm:col-span-2">
                <label className="text-xs text-slate-500">Nombre *</label>
                <input required value={draft.name || ''} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
              </div>
              <div>
                <label className="text-xs text-slate-500">Código interno (auto)</label>
                <input value={draft.internalCode || ''} onChange={(e) => setDraft({ ...draft, internalCode: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono" />
              </div>
              <div>
                <label className="text-xs text-slate-500">Código de barras (opcional)</label>
                <input value={draft.barcode || ''} onChange={(e) => setDraft({ ...draft, barcode: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono" />
              </div>
              <div>
                <label className="text-xs text-slate-500">Categoría</label>
                <input value={draft.category || ''} onChange={(e) => setDraft({ ...draft, category: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
              </div>
              <div>
                <label className="text-xs text-slate-500">Marca</label>
                <input value={draft.brand || ''} onChange={(e) => setDraft({ ...draft, brand: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
              </div>
              <div>
                <label className="text-xs text-slate-500">Precio de costo</label>
                <input
                  type="number"
                  step="any"
                  value={draft.costPrice ?? 0}
                  onChange={(e) => setDraft({ ...draft, costPrice: Number(e.target.value) })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="text-xs text-slate-500">Precio de venta *</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={draft.salePrice ?? 0}
                  onChange={(e) => setDraft({ ...draft, salePrice: Number(e.target.value) })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono tabular-nums"
                />
              </div>

              {draft.itemType !== 'service' && (
                <>
                  <div>
                    <label className="text-xs text-slate-500">Stock actual (admite decimales)</label>
                    <input type="number" step="any" value={draft.stock ?? 0} onChange={(e) => setDraft({ ...draft, stock: Number(e.target.value) })} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono tabular-nums" />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500">Unidad de medida</label>
                    <select value={draft.unit || 'Unidad'} onChange={(e) => setDraft({ ...draft, unit: e.target.value as UnitOfMeasure })} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                      {UNITS_OF_MEASURE.map((u) => <option key={u} value={u}>{u}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-slate-500">Stock mínimo</label>
                    <input type="number" step="any" value={draft.minStock ?? 0} onChange={(e) => setDraft({ ...draft, minStock: Number(e.target.value) })} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono tabular-nums" />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500">Factor de conversión (ej: caja de 100)</label>
                    <input type="number" step="any" value={draft.conversionFactor ?? 1} onChange={(e) => setDraft({ ...draft, conversionFactor: Number(e.target.value) })} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono tabular-nums" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-amber-700 dark:text-amber-400">Ubicación principal (ej: C1, A-01)</label>
                    <input
                      list="loc-suggestions"
                      value={draft.primaryLocationCode || ''}
                      onChange={(e) => setDraft({ ...draft, primaryLocationCode: e.target.value.toUpperCase() })}
                      placeholder="C1"
                      className="w-full h-10 px-3 rounded-lg border border-amber-400 dark:border-amber-700 bg-transparent font-mono font-bold"
                    />
                    <datalist id="loc-suggestions">
                      {locations.map((l) => <option key={l.id} value={l.code}>{l.label}</option>)}
                    </datalist>
                  </div>
                  <div>
                    <label className="text-xs text-slate-500">Ubicación depósito</label>
                    <input
                      list="loc-suggestions"
                      value={draft.warehouseLocationCode || ''}
                      onChange={(e) => setDraft({ ...draft, warehouseLocationCode: e.target.value.toUpperCase() })}
                      placeholder="ESTANTE-12"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button type="button" onClick={() => setEditorOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm cursor-pointer">Cancelar</button>
              <button type="submit" className="px-5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer">Guardar</button>
            </div>
          </form>
        </div>
      )}

      {/* Bulk Price Update Preview Modal */}
      {bulkOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Actualización masiva de precios</h3>
              <button onClick={() => setBulkOpen(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-500">Categoría</label>
                <select value={bulkCategory} onChange={(e) => setBulkCategory(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                  <option value="all">Todas</option>
                  {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-500">Variación (%)</label>
                <input type="number" value={bulkPercent} onChange={(e) => setBulkPercent(Number(e.target.value))} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono tabular-nums" />
              </div>
            </div>
            <div className="max-h-56 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {bulkPreview.slice(0, 20).map((b) => (
                <div key={b.id} className="px-3 py-2 flex items-center justify-between gap-2">
                  <span className="truncate">{b.name}</span>
                  <span className="font-mono tabular-nums shrink-0">
                    {formatARS(b.oldPrice)} → <strong>{formatARS(b.newPrice)}</strong>
                  </span>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setBulkOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm cursor-pointer">Cancelar</button>
              <button onClick={applyBulkUpdate} className="px-5 py-2 rounded-lg bg-blue-700 text-white text-sm font-semibold cursor-pointer">Confirmar ({bulkPreview.length})</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
