import React, { useEffect, useState } from 'react';
import { Moon, Plus, Save, Settings, Sun } from 'lucide-react';
import { fetchBranches, saveBranch, updateTenantSettings } from '../../services/firestoreService';
import { useAppStore } from '../../stores/useAppStore';
import { Branch, Tenant } from '../../types';
import { makeId } from '../../utils/format';

export function SettingsView() {
  const tenant = useAppStore((s) => s.tenant);
  const setTenant = useAppStore((s) => s.setTenant);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const notify = useAppStore((s) => s.notify);

  const [form, setForm] = useState<Partial<Tenant>>(tenant || {});
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchName, setBranchName] = useState('');
  const [branchAddress, setBranchAddress] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (tenant) {
      setForm(tenant);
      fetchBranches(tenant.id).then(setBranches).catch(() => {});
    }
  }, [tenant?.id]);

  if (!tenant) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const patch: Partial<Tenant> = {
        name: form.name?.trim() || tenant.name,
        legalName: form.legalName || '',
        cuit: form.cuit || '',
        address: form.address || '',
        phone: form.phone || '',
        whatsapp: form.whatsapp || '',
        email: form.email || '',
        currency: form.currency || 'ARS',
        taxRate: Number(form.taxRate ?? 21),
        ticketFooter: form.ticketFooter || '',
        printerPaperSize: form.printerPaperSize || '80mm',
        arcaPointOfSale: form.arcaPointOfSale || '00001',
        arcaCondition: form.arcaCondition || 'Responsable Inscripto',
      };
      await updateTenantSettings(tenant.id, patch);
      setTenant({ ...tenant, ...patch });
      notify('Configuración guardada correctamente.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error guardando configuración.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddBranch = async () => {
    if (!branchName.trim()) return;
    const br: Branch = {
      id: makeId('br'),
      tenantId: tenant.id,
      name: branchName.trim(),
      address: branchAddress.trim(),
      active: true,
      createdAt: new Date().toISOString(),
    };
    await saveBranch(tenant.id, br);
    setBranches((prev) => [...prev, br]);
    setBranchName('');
    setBranchAddress('');
    notify('Sucursal agregada.', 'success');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <Settings className="w-6 h-6 text-blue-700 dark:text-blue-400" />
            Configuración general y ARCA
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Datos del comercio, tickets, impresoras, sucursales y preparación fiscal Argentina.
          </p>
        </div>
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              theme === 'light' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            Claro
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              theme === 'dark' ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            Oscuro
          </button>
        </div>
      </div>

      <form onSubmit={handleSave} className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5 text-sm">
        <h2 className="font-display font-bold text-base">Identidad comercial</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-slate-500">Nombre comercial</label>
            <input required value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
          </div>
          <div>
            <label className="text-xs text-slate-500">Razón social</label>
            <input value={form.legalName || ''} onChange={(e) => setForm({ ...form, legalName: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
          </div>
          <div>
            <label className="text-xs text-slate-500">CUIT</label>
            <input value={form.cuit || ''} onChange={(e) => setForm({ ...form, cuit: e.target.value })} placeholder="30-00000000-0" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono" />
          </div>
          <div>
            <label className="text-xs text-slate-500">Dirección</label>
            <input value={form.address || ''} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
          </div>
          <div>
            <label className="text-xs text-slate-500">WhatsApp comercial</label>
            <input value={form.whatsapp || ''} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-slate-500">Moneda</label>
              <select value={form.currency || 'ARS'} onChange={(e) => setForm({ ...form, currency: e.target.value })} className="w-full h-10 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                <option value="ARS">ARS ($)</option>
                <option value="USD">USD (US$)</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-500">IVA por defecto (%)</label>
              <input type="number" value={form.taxRate ?? 21} onChange={(e) => setForm({ ...form, taxRate: Number(e.target.value) })} className="w-full h-10 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono tabular-nums" />
            </div>
          </div>
        </div>

        <h2 className="font-display font-bold text-base pt-3 border-t border-slate-200 dark:border-slate-800">Impresoras y tickets internos</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-slate-500">Formato de papel</label>
            <select value={form.printerPaperSize || '80mm'} onChange={(e) => setForm({ ...form, printerPaperSize: e.target.value as Tenant['printerPaperSize'] })} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
              <option value="58mm">Térmica 58mm</option>
              <option value="80mm">Térmica 80mm</option>
              <option value="A4">Hoja A4</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-slate-500">Mensaje de agradecimiento en ticket</label>
            <input value={form.ticketFooter || ''} onChange={(e) => setForm({ ...form, ticketFooter: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
          </div>
        </div>

        <h2 className="font-display font-bold text-base pt-3 border-t border-slate-200 dark:border-slate-800">Datos fiscales ARCA (Argentina)</h2>
        <p className="text-xs text-slate-500">
          El sistema diferencia siempre los tickets internos de comprobantes fiscales. No emite facturas electrónicas simuladas. Cargá tus datos para la integración oficial con certificados WSFEv1.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-slate-500">Condición frente al IVA</label>
            <select value={form.arcaCondition || 'Responsable Inscripto'} onChange={(e) => setForm({ ...form, arcaCondition: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
              <option value="Responsable Inscripto">Responsable Inscripto</option>
              <option value="Monotributo">Monotributo</option>
              <option value="Exento">Exento</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-slate-500">Punto de venta ARCA</label>
            <input value={form.arcaPointOfSale || '00001'} onChange={(e) => setForm({ ...form, arcaPointOfSale: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono" />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-semibold cursor-pointer">
            <Save className="w-4 h-4" />
            {saving ? 'Guardando...' : 'Guardar configuración'}
          </button>
        </div>
      </form>

      {/* Branches */}
      <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <h2 className="font-display font-bold text-base">Sucursales ({branches.length})</h2>
        <div className="space-y-2 text-sm">
          {branches.map((b) => (
            <div key={b.id} className="py-2 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 flex justify-between">
              <span className="font-medium">{b.name}</span>
              <span className="text-xs text-slate-500">{b.address || 'Principal'}</span>
            </div>
          ))}
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input value={branchName} onChange={(e) => setBranchName(e.target.value)} placeholder="Nombre nueva sucursal" className="flex-1 h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
          <input value={branchAddress} onChange={(e) => setBranchAddress(e.target.value)} placeholder="Dirección" className="flex-1 h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
          <button type="button" onClick={handleAddBranch} className="inline-flex items-center justify-center gap-1 px-4 h-10 rounded-lg bg-slate-900 dark:bg-blue-700 text-white text-xs font-semibold cursor-pointer">
            <Plus className="w-4 h-4" /> Agregar
          </button>
        </div>
      </div>
    </div>
  );
}
