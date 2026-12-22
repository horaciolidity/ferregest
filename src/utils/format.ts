import { EmployeePermissions, UserRole } from '../types';

export function formatARS(value: number, currency = 'ARS'): string {
  const num = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: currency === 'USD' ? 'USD' : 'ARS',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatQty(value: number): string {
  const num = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  }).format(num);
}

export function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

export function makeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function makeInternalCode(prefix = 'ART'): string {
  const num = Math.floor(10000 + Math.random() * 89999);
  return `${prefix}-${num}`;
}

export function daysUntil(iso?: string): number {
  if (!iso) return 0;
  const target = new Date(iso).getTime();
  if (Number.isNaN(target)) return 0;
  return Math.ceil((target - Date.now()) / (1000 * 60 * 60 * 24));
}

export function addDaysIso(baseIso: string | undefined, days: number): string {
  const base = baseIso ? new Date(baseIso).getTime() : Date.now();
  const start = Number.isNaN(base) ? Date.now() : Math.max(base, Date.now());
  return new Date(start + days * 24 * 60 * 60 * 1000).toISOString();
}

export function buildCsv(headers: string[], rows: (string | number | boolean | undefined)[][]): string {
  const escape = (val: string | number | boolean | undefined) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  return [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
}

export function downloadFile(filename: string, content: string, mime = 'text/csv;charset=utf-8;'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function buildWhatsAppLink(phone: string | undefined, message: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  const cleanPhone = digits.length >= 8 ? digits : '';
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}

export function defaultPermissionsForRole(role: Exclude<UserRole, 'superadmin'>): EmployeePermissions {
  switch (role) {
    case 'owner':
    case 'admin':
      return {
        canSell: true,
        canDiscount: true,
        canEditPrice: true,
        canViewCosts: true,
        canViewProfits: true,
        canAddProduct: true,
        canEditStock: true,
        canDeleteProduct: true,
        canRefund: true,
        canOpenRegister: true,
        canCloseRegister: true,
        canViewReports: true,
        canManageCustomers: true,
        canManageSuppliers: true,
        canCreateRegister: true,
      };
    case 'manager':
      return {
        canSell: true,
        canDiscount: true,
        canEditPrice: true,
        canViewCosts: true,
        canViewProfits: true,
        canAddProduct: true,
        canEditStock: true,
        canDeleteProduct: false,
        canRefund: true,
        canOpenRegister: true,
        canCloseRegister: true,
        canViewReports: true,
        canManageCustomers: true,
        canManageSuppliers: true,
        canCreateRegister: false,
      };
    case 'cashier':
      return {
        canSell: true,
        canDiscount: true,
        canEditPrice: false,
        canViewCosts: false,
        canViewProfits: false,
        canAddProduct: false,
        canEditStock: false,
        canDeleteProduct: false,
        canRefund: false,
        canOpenRegister: true,
        canCloseRegister: true,
        canViewReports: false,
        canManageCustomers: true,
        canManageSuppliers: false,
        canCreateRegister: false,
      };
    case 'seller':
      return {
        canSell: true,
        canDiscount: false,
        canEditPrice: false,
        canViewCosts: false,
        canViewProfits: false,
        canAddProduct: false,
        canEditStock: false,
        canDeleteProduct: false,
        canRefund: false,
        canOpenRegister: false,
        canCloseRegister: false,
        canViewReports: false,
        canManageCustomers: true,
        canManageSuppliers: false,
        canCreateRegister: false,
      };
    case 'warehouse':
    default:
      return {
        canSell: false,
        canDiscount: false,
        canEditPrice: false,
        canViewCosts: false,
        canViewProfits: false,
        canAddProduct: true,
        canEditStock: true,
        canDeleteProduct: false,
        canRefund: false,
        canOpenRegister: false,
        canCloseRegister: false,
        canViewReports: false,
        canManageCustomers: false,
        canManageSuppliers: true,
        canCreateRegister: false,
      };
  }
}

export const SUBSCRIPTION_STATUS_LABELS: Record<string, { label: string; className: string }> = {
  trial: { label: 'Prueba gratuita', className: 'text-blue-700 dark:text-blue-300' },
  active: { label: 'Activa', className: 'text-emerald-700 dark:text-emerald-400' },
  expired: { label: 'Vencida', className: 'text-amber-700 dark:text-amber-400' },
  cancelled: { label: 'Cancelada', className: 'text-slate-600 dark:text-slate-400' },
  suspended: { label: 'Suspendida', className: 'text-red-700 dark:text-red-400' },
};

export const ROLE_LABELS: Record<string, string> = {
  superadmin: 'Superadmin',
  owner: 'Propietario',
  admin: 'Administrador',
  manager: 'Encargado',
  cashier: 'Cajero',
  seller: 'Vendedor',
  warehouse: 'Depósito',
};

export const UNITS_OF_MEASURE = [
  'Unidad',
  'Metro',
  'Centímetro',
  'Kilogramo',
  'Gramo',
  'Litro',
  'Mililitro',
  'Caja',
  'Bolsa',
  'Rollo',
  'Paquete',
  'Docena',
  'Juego',
  'Metro cuadrado',
] as const;

export const LOCATION_TYPES = [
  { value: 'cajon', label: 'Cajón' },
  { value: 'estanteria', label: 'Estantería' },
  { value: 'pasillo', label: 'Pasillo' },
  { value: 'deposito', label: 'Depósito' },
  { value: 'bandeja', label: 'Bandeja' },
  { value: 'compartimento', label: 'Compartimento' },
  { value: 'sector', label: 'Sector' },
] as const;

export const PAYMENT_METHODS = [
  'Efectivo',
  'Transferencia',
  'Mercado Pago',
  'Tarjeta de débito',
  'Tarjeta de crédito',
  'Cuenta corriente',
  'Otro',
] as const;

export const TUTORIAL_STEPS = [
  { step: 1, title: 'Configurar nombre y logo', description: 'Personalizá la identidad comercial de tu ferretería, CUIT, dirección y mensaje de ticket.', targetView: 'settings' },
  { step: 2, title: 'Crear primera caja', description: 'Habilitá tus cajas de mostrador o depósito protegidas con clave de administrador.', targetView: 'registers' },
  { step: 3, title: 'Crear ubicaciones físicas', description: 'Organizá tus cajones, estanterías y pasillos (ej: C1, A-01, ESTANTE-4) para encontrar todo al instante.', targetView: 'locations' },
  { step: 4, title: 'Agregar primer producto', description: 'Cargá artículos con unidad decimal, código interno automático y ubicación principal visible.', targetView: 'products' },
  { step: 5, title: 'Configurar precios y stock', description: 'Definí costos, márgenes, stock mínimo y listas Mayorista/Minorista.', targetView: 'inventory' },
  { step: 6, title: 'Realizar primera venta', description: 'Usá el POS táctil o lector de barras, cobrá con pagos mixtos y calculá vuelto.', targetView: 'pos' },
  { step: 7, title: 'Configurar impresora', description: 'Elegí formato térmico de 58mm, 80mm o A4 para tickets y etiquetas con QR.', targetView: 'settings' },
  { step: 8, title: 'Activar pantalla cliente', description: 'Abrí un monitor secundario para mostrar productos, total y promociones al cliente.', targetView: 'display' },
  { step: 9, title: 'Crear empleados y roles', description: 'Asigná permisos granulares a cajeros, vendedores y personal de depósito.', targetView: 'employees' },
  { step: 10, title: 'Consultar reportes', description: 'Controlá rentabilidad, ventas por caja, productos más vendidos y cuentas por cobrar.', targetView: 'reports' },
] as const;
