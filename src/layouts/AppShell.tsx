import React from 'react';
import { signOut } from 'firebase/auth';
import {
  BarChart3,
  CreditCard,
  FileText,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Monitor,
  Moon,
  Package,
  Search,
  Settings,
  Shield,
  ShoppingCart,
  Sun,
  Tags,
  Truck,
  Users,
  Wallet,
  Warehouse,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { auth, SUPERADMIN_EMAIL } from '../config/firebase';
import { useAppStore } from '../stores/useAppStore';
import { AppView } from '../types';

const NAV_ITEMS: { id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Inicio', icon: LayoutDashboard },
  { id: 'pos', label: 'POS Ventas', icon: ShoppingCart },
  { id: 'products', label: 'Productos', icon: Package },
  { id: 'locations', label: 'Ubicaciones', icon: MapPin },
  { id: 'inventory', label: 'Inventario', icon: Warehouse },
  { id: 'registers', label: 'Cajas', icon: Wallet },
  { id: 'display', label: 'Pantalla cliente', icon: Monitor },
  { id: 'customers', label: 'Clientes', icon: Users },
  { id: 'suppliers', label: 'Proveedores', icon: Truck },
  { id: 'quotations', label: 'Presupuestos', icon: FileText },
  { id: 'pricelists', label: 'Listas precios', icon: Tags },
  { id: 'reports', label: 'Reportes', icon: BarChart3 },
  { id: 'employees', label: 'Empleados', icon: Users },
  { id: 'subscription', label: 'Suscripción', icon: CreditCard },
  { id: 'tutorial', label: 'Tutorial', icon: GraduationCap },
  { id: 'settings', label: 'Configuración', icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const tenant = useAppStore((s) => s.tenant);
  const userProfile = useAppStore((s) => s.userProfile);
  const userEmail = useAppStore((s) => s.userEmail);
  const emailVerified = useAppStore((s) => s.emailVerified);
  const activeView = useAppStore((s) => s.activeView);
  const setActiveView = useAppStore((s) => s.setActiveView);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const globalSearch = useAppStore((s) => s.globalSearch);
  const setGlobalSearch = useAppStore((s) => s.setGlobalSearch);
  const mobileMenuOpen = useAppStore((s) => s.mobileMenuOpen);
  const setMobileMenuOpen = useAppStore((s) => s.setMobileMenuOpen);
  const helpOpen = useAppStore((s) => s.helpOpen);
  const setHelpOpen = useAppStore((s) => s.setHelpOpen);
  const resetSession = useAppStore((s) => s.resetSession);

  const isSuperAdmin = emailVerified && (userEmail === SUPERADMIN_EMAIL || userProfile?.role === 'superadmin');

  const handleLogout = async () => {
    await signOut(auth);
    resetSession();
  };

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (globalSearch.trim()) setActiveView('products');
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-60 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 sticky top-0 h-screen no-print">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-200 dark:border-slate-800">
          <BrandLogo size="md" />
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white truncate">
            FerreGest
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveView(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}

          {isSuperAdmin && (
            <button
              onClick={() => setActiveView('superadmin')}
              className={`w-full mt-2 pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-semibold cursor-pointer ${
                activeView === 'superadmin'
                  ? 'bg-slate-900 text-white dark:bg-blue-700'
                  : 'text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Shield className="w-4 h-4 shrink-0" />
              <span>Superadmin</span>
            </button>
          )}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <button
              onClick={() => setTheme('light')}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                theme === 'light'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              Claro
            </button>
            <button
              onClick={() => setTheme('dark')}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                theme === 'dark'
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              Oscuro
            </button>
          </div>
          <div className="px-3 py-1 text-xs text-slate-500 truncate">
            {tenant?.name || userProfile?.displayName}
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar (compact <=56px on mobile to honor 15% sticky cap) */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <div className="lg:hidden flex items-center gap-2 min-w-0">
              <BrandLogo size="sm" />
              <span className="font-display font-bold text-base truncate">
                {tenant?.name || 'FerreGest'}
              </span>
            </div>
            <form onSubmit={handleGlobalSearchSubmit} className="hidden sm:block relative w-64 md:w-80">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Buscar producto o ubicación (C1)..."
                className="w-full h-9 pl-9 pr-3 rounded-lg bg-slate-100 dark:bg-slate-950 border border-transparent focus:border-blue-500 text-xs focus:outline-none"
              />
            </form>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => setHelpOpen(true)}
              aria-label="Centro de ayuda"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <button
              onClick={toggleTheme}
              aria-label="Cambiar tema"
              className="min-h-[40px] px-2.5 flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span className="hidden sm:inline">{theme === 'dark' ? 'Claro' : 'Oscuro'}</span>
            </button>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-28 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Thumb-Zone Tab Bar (56px height) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-14 pb-safe bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center no-print">
        {[
          { id: 'dashboard' as AppView, label: 'Inicio', icon: LayoutDashboard },
          { id: 'pos' as AppView, label: 'POS', icon: ShoppingCart },
          { id: 'products' as AppView, label: 'Artículos', icon: Package },
          { id: 'locations' as AppView, label: 'Ubicac.', icon: MapPin },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveView(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                active ? 'text-blue-700 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          onClick={() => setMobileMenuOpen(true)}
          className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-slate-500 dark:text-slate-400 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
          <span>Más</span>
        </button>
      </nav>

      {/* Mobile Slide-Up Menu Sheet */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex flex-col justify-end no-print">
          <div className="bg-white dark:bg-slate-900 rounded-t-3xl max-h-[82vh] flex flex-col">
            <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3 mb-2" />
            <div className="px-5 py-2 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <span className="font-display font-bold">{tenant?.name || 'Menú'}</span>
              <button onClick={() => setMobileMenuOpen(false)} className="p-2 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="overflow-y-auto p-4 grid grid-cols-2 gap-2">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveView(item.id)}
                    className={`min-h-[48px] px-3 rounded-xl border flex items-center gap-2 text-xs font-medium cursor-pointer ${
                      activeView === item.id
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
              {isSuperAdmin && (
                <button
                  onClick={() => setActiveView('superadmin')}
                  className="col-span-2 min-h-[48px] px-3 rounded-xl bg-slate-900 dark:bg-blue-700 text-white flex items-center justify-center gap-2 text-sm font-semibold cursor-pointer"
                >
                  <Shield className="w-4 h-4" /> Panel Superadmin
                </button>
              )}
              <div className="col-span-2 grid grid-cols-2 gap-1 p-1 mt-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <button
                  onClick={() => setTheme('light')}
                  className={`min-h-[44px] rounded-lg flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer ${
                    theme === 'light' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                  }`}
                >
                  <Sun className="w-4 h-4" /> Tema claro
                </button>
                <button
                  onClick={() => setTheme('dark')}
                  className={`min-h-[44px] rounded-lg flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer ${
                    theme === 'dark' ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-500'
                  }`}
                >
                  <Moon className="w-4 h-4" /> Tema oscuro
                </button>
              </div>
              <button
                onClick={handleLogout}
                className="col-span-2 mt-2 min-h-[44px] rounded-xl border border-red-200 dark:border-red-900 text-red-600 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-4 h-4" /> Cerrar sesión
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Help Center Modal */}
      {helpOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 no-print">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 space-y-4 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg">Centro de ayuda</h3>
              <button onClick={() => setHelpOpen(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
              <p><strong>Ubicaciones rápidas:</strong> Buscá códigos como <span className="font-mono text-amber-700">C1</span> o <span className="font-mono text-amber-700">A-01</span> en el buscador superior, Productos o POS para encontrar cualquier cajón al instante.</p>
              <p><strong>Pagos mixtos:</strong> En el cobro del POS tocá <em>+ Dividir en otro medio de pago</em> para combinar efectivo, transferencia o cuenta corriente.</p>
              <p><strong>Unidades decimales:</strong> En artículos vendidos por metro o kg podés escribir valores como <span className="font-mono">2.5</span> directamente en el carrito.</p>
            </div>
            <button
              onClick={() => {
                setHelpOpen(false);
                setActiveView('tutorial');
              }}
              className="w-full h-10 rounded-lg bg-blue-700 text-white text-sm font-semibold cursor-pointer"
            >
              Abrir tutorial paso a paso
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
