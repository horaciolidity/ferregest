import { create } from 'zustand';
import { AppView, SaleItem, SubscriptionPlan, Tenant, UserProfile } from '../types';

export interface SuspendedSale {
  id: string;
  label: string;
  customerName?: string;
  customerId?: string;
  items: SaleItem[];
  generalDiscountPercent: number;
  createdAt: string;
}

export interface ToastNotice {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
}

interface AppState {
  authReady: boolean;
  userUid: string | null;
  userEmail: string | null;
  emailVerified: boolean;
  userProfile: UserProfile | null;
  tenant: Tenant | null;
  plans: SubscriptionPlan[];
  activeView: AppView;
  activeRegisterId: string | null;
  theme: 'light' | 'dark';
  globalSearch: string;
  mobileMenuOpen: boolean;
  helpOpen: boolean;
  toasts: ToastNotice[];
  suspendedSales: SuspendedSale[];

  setAuthState: (payload: {
    authReady: boolean;
    userUid: string | null;
    userEmail: string | null;
    emailVerified: boolean;
  }) => void;
  setUserProfile: (profile: UserProfile | null) => void;
  setTenant: (tenant: Tenant | null) => void;
  setPlans: (plans: SubscriptionPlan[]) => void;
  setActiveView: (view: AppView) => void;
  setActiveRegisterId: (id: string | null) => void;
  toggleTheme: () => void;
  setTheme: (theme: 'light' | 'dark') => void;
  setGlobalSearch: (q: string) => void;
  setMobileMenuOpen: (open: boolean) => void;
  setHelpOpen: (open: boolean) => void;
  notify: (message: string, type?: ToastNotice['type']) => void;
  dismissToast: (id: string) => void;
  addSuspendedSale: (sale: SuspendedSale) => void;
  removeSuspendedSale: (id: string) => void;
  resetSession: () => void;
}

function getInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem('ferregest-theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

function loadSuspendedSales(): SuspendedSale[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem('ferregest-suspended-sales');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const useAppStore = create<AppState>((set) => ({
  authReady: false,
  userUid: null,
  userEmail: null,
  emailVerified: false,
  userProfile: null,
  tenant: null,
  plans: [],
  activeView: 'dashboard',
  activeRegisterId: null,
  theme: getInitialTheme(),
  globalSearch: '',
  mobileMenuOpen: false,
  helpOpen: false,
  toasts: [],
  suspendedSales: loadSuspendedSales(),

  setAuthState: (payload) => set(payload),
  setUserProfile: (userProfile) => set({ userProfile }),
  setTenant: (tenant) => set({ tenant }),
  setPlans: (plans) => set({ plans }),
  setActiveView: (activeView) => set({ activeView, mobileMenuOpen: false }),
  setActiveRegisterId: (activeRegisterId) => set({ activeRegisterId }),
  setTheme: (theme) => {
    try {
      window.localStorage.setItem('ferregest-theme', theme);
    } catch {
      // ignore
    }
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', theme === 'dark');
    }
    set({ theme });
  },
  toggleTheme: () =>
    set((state) => {
      const next = state.theme === 'dark' ? 'light' : 'dark';
      try {
        window.localStorage.setItem('ferregest-theme', next);
      } catch {
        // ignore
      }
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', next === 'dark');
      }
      return { theme: next };
    }),
  setGlobalSearch: (globalSearch) => set({ globalSearch }),
  setMobileMenuOpen: (mobileMenuOpen) => set({ mobileMenuOpen }),
  setHelpOpen: (helpOpen) => set({ helpOpen }),
  notify: (message, type = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((state) => ({
      toasts: [...state.toasts.slice(-3), { id, type, message }],
    }));
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
    }, 4200);
  },
  dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
  addSuspendedSale: (sale) =>
    set((state) => {
      const next = [sale, ...state.suspendedSales].slice(0, 12);
      try {
        window.localStorage.setItem('ferregest-suspended-sales', JSON.stringify(next));
      } catch {
        // ignore
      }
      return { suspendedSales: next };
    }),
  removeSuspendedSale: (id) =>
    set((state) => {
      const next = state.suspendedSales.filter((s) => s.id !== id);
      try {
        window.localStorage.setItem('ferregest-suspended-sales', JSON.stringify(next));
      } catch {
        // ignore
      }
      return { suspendedSales: next };
    }),
  resetSession: () =>
    set({
      userProfile: null,
      tenant: null,
      activeView: 'dashboard',
      activeRegisterId: null,
      globalSearch: '',
      mobileMenuOpen: false,
    }),
}));
