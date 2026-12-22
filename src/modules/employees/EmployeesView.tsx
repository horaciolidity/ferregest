import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Users, X } from 'lucide-react';
import { deleteEmployee, fetchEmployees, saveEmployee } from '../../services/firestoreService';
import { useAppStore } from '../../stores/useAppStore';
import { Employee, EmployeePermissions, UserRole } from '../../types';
import { defaultPermissionsForRole, makeId, ROLE_LABELS } from '../../utils/format';

const PERM_LABELS: { key: keyof EmployeePermissions; label: string }[] = [
  { key: 'canSell', label: 'Realizar ventas' },
  { key: 'canDiscount', label: 'Aplicar descuentos' },
  { key: 'canEditPrice', label: 'Modificar precios' },
  { key: 'canViewCosts', label: 'Consultar costos' },
  { key: 'canViewProfits', label: 'Consultar ganancias' },
  { key: 'canAddProduct', label: 'Agregar productos' },
  { key: 'canEditStock', label: 'Modificar stock' },
  { key: 'canDeleteProduct', label: 'Eliminar productos' },
  { key: 'canRefund', label: 'Realizar devoluciones' },
  { key: 'canOpenRegister', label: 'Abrir caja' },
  { key: 'canCloseRegister', label: 'Cerrar caja' },
  { key: 'canViewReports', label: 'Consultar informes' },
  { key: 'canManageCustomers', label: 'Gestionar clientes' },
  { key: 'canManageSuppliers', label: 'Gestionar proveedores' },
  { key: 'canCreateRegister', label: 'Crear cajas' },
];

export function EmployeesView() {
  const tenant = useAppStore((s) => s.tenant);
  const notify = useAppStore((s) => s.notify);

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Employee | null>(null);

  const load = async () => {
    if (!tenant) return;
    setEmployees(await fetchEmployees(tenant.id));
  };

  useEffect(() => {
    load();
  }, [tenant?.id]);

  const startNew = () => {
    setDraft({
      id: makeId('emp'),
      tenantId: tenant?.id || '',
      fullName: '',
      email: '',
      phone: '',
      role: 'cashier',
      active: true,
      permissions: defaultPermissionsForRole('cashier'),
      createdAt: new Date().toISOString(),
    });
    setOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenant || !draft?.fullName.trim()) return;
    await saveEmployee(tenant.id, { ...draft, tenantId: tenant.id });
    notify('Empleado y permisos guardados.', 'success');
    setOpen(false);
    await load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <Users className="w-6 h-6 text-blue-700 dark:text-blue-400" />
            Empleados y permisos
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Asigná roles y permisos granulares. No se almacenan contraseñas en texto plano.
          </p>
        </div>
        <button onClick={startNew} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold cursor-pointer self-start">
          <Plus className="w-4 h-4" /> Nuevo empleado
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {employees.map((emp) => (
          <div key={emp.id} className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-semibold">{emp.fullName}</div>
                <div className="text-xs text-slate-500">{ROLE_LABELS[emp.role]} · {emp.email}</div>
              </div>
              <button onClick={async () => { if (!tenant) return; await deleteEmployee(tenant.id, emp.id); await load(); }} className="text-slate-400 hover:text-red-600 cursor-pointer">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {Object.values(emp.permissions).filter(Boolean).length} de {PERM_LABELS.length} permisos habilitados
            </div>
            <button onClick={() => { setDraft({ ...emp }); setOpen(true); }} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer">
              Editar permisos
            </button>
          </div>
        ))}
        {employees.length === 0 && (
          <div className="col-span-full py-10 text-center text-sm text-slate-500 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl">
            Todavía no cargaste empleados adicionales.
          </div>
        )}
      </div>

      {open && draft && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="bg-white dark:bg-slate-900 rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 border border-slate-200 dark:border-slate-800 text-sm">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg">Ficha de empleado</h3>
              <button type="button" onClick={() => setOpen(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required value={draft.fullName} onChange={(e) => setDraft({ ...draft, fullName: e.target.value })} placeholder="Nombre completo *" className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
              <input required type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} placeholder="Email *" className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
              <input value={draft.phone || ''} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} placeholder="Teléfono" className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent" />
              <select
                value={draft.role}
                onChange={(e) => {
                  const r = e.target.value as Exclude<UserRole, 'superadmin'>;
                  setDraft({ ...draft, role: r, permissions: defaultPermissionsForRole(r) });
                }}
                className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="admin">Administrador</option>
                <option value="manager">Encargado</option>
                <option value="cashier">Cajero</option>
                <option value="seller">Vendedor</option>
                <option value="warehouse">Depósito</option>
              </select>
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-xs font-medium text-slate-500 mb-2">Permisos detallados</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {PERM_LABELS.map((pl) => (
                  <label key={pl.key} className="flex items-center gap-2 py-1">
                    <input
                      type="checkbox"
                      checked={Boolean(draft.permissions[pl.key])}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          permissions: { ...draft.permissions, [pl.key]: e.target.checked },
                        })
                      }
                    />
                    {pl.label}
                  </label>
                ))}
              </div>
            </div>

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
