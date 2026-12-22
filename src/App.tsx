import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { BrandLogo } from './components/BrandLogo';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastContainer } from './components/ToastContainer';
import { auth, testConnection } from './config/firebase';
import { AppShell } from './layouts/AppShell';
import { AuthOnboarding } from './modules/auth/AuthOnboarding';
import { LandingPage } from './modules/auth/LandingPage';
import { RegistersView } from './modules/cash-registers/RegistersView';
import { CustomerDisplayView } from './modules/customer-display/CustomerDisplayView';
import { CustomersView } from './modules/customers/CustomersView';
import { DashboardView } from './modules/dashboard/DashboardView';
import { EmployeesView } from './modules/employees/EmployeesView';
import { InventoryView } from './modules/inventory/InventoryView';
import { LocationsView } from './modules/locations/LocationsView';
import { PosView } from './modules/pos/PosView';
import { PriceListsView } from './modules/pricelists/PriceListsView';
import { ProductsView } from './modules/products/ProductsView';
import { QuotationsView } from './modules/quotations/QuotationsView';
import { ReportsView } from './modules/reports/ReportsView';
import { SettingsView } from './modules/settings/SettingsView';
import { SubscriptionView } from './modules/subscriptions/SubscriptionView';
import { SuperadminView } from './modules/superadmin/SuperadminView';
import { SuppliersView } from './modules/suppliers/SuppliersView';
import { TutorialView } from './modules/tutorial/TutorialView';
import { fetchPlans, fetchTenant, fetchUserProfile } from './services/firestoreService';
import { useAppStore } from './stores/useAppStore';

function MainRouter() {
  const authReady = useAppStore((s) => s.authReady);
  const userUid = useAppStore((s) => s.userUid);
  const userProfile = useAppStore((s) => s.userProfile);
  const tenant = useAppStore((s) => s.tenant);
  const plans = useAppStore((s) => s.plans);
  const activeView = useAppStore((s) => s.activeView);
  const setAuthState = useAppStore((s) => s.setAuthState);
  const setUserProfile = useAppStore((s) => s.setUserProfile);
  const setTenant = useAppStore((s) => s.setTenant);
  const setPlans = useAppStore((s) => s.setPlans);
  const setActiveView = useAppStore((s) => s.setActiveView);
  const theme = useAppStore((s) => s.theme);

  const [showAuth, setShowAuth] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState('standard');
  const [loadingProfile, setLoadingProfile] = useState(false);

  // Sync dark class on initial mount
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Test Firestore connectivity & fetch live DB plans
  useEffect(() => {
    testConnection();
    fetchPlans().then(setPlans);
  }, []);

  // Auth Readiness Gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setAuthState({
          authReady: true,
          userUid: null,
          userEmail: null,
          emailVerified: false,
        });
        setUserProfile(null);
        setTenant(null);
        setLoadingProfile(false);
        return;
      }

      setAuthState({
        authReady: true,
        userUid: user.uid,
        userEmail: user.email,
        emailVerified: user.emailVerified,
      });

      setLoadingProfile(true);
      try {
        const profile = await fetchUserProfile(user.uid);
        setUserProfile(profile);
        if (profile?.tenantId) {
          const t = await fetchTenant(profile.tenantId);
          setTenant(t);
        } else {
          setTenant(null);
        }
      } catch (err) {
        console.warn('Profile load error:', err);
      } finally {
        setLoadingProfile(false);
      }
    });
    return unsub;
  }, []);

  if (!authReady || loadingProfile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300">
        <div className="text-center space-y-3 flex flex-col items-center">
          <BrandLogo size="lg" />
          <div className="font-display text-xl font-bold text-slate-900 dark:text-white">FerreGest</div>
          <p className="text-xs text-slate-500">Cargando espacio seguro...</p>
        </div>
      </div>
    );
  }

  // Unauthenticated state -> Landing or Login
  if (!userUid) {
    if (showAuth) {
      return (
        <AuthOnboarding
          mode="login"
          selectedPlanId={selectedPlanId}
          plans={plans}
          onBack={() => setShowAuth(false)}
          onComplete={() => setShowAuth(false)}
        />
      );
    }
    return (
      <LandingPage
        plans={plans}
        onStartAuth={(planId) => {
          if (planId) setSelectedPlanId(planId);
          setShowAuth(true);
        }}
      />
    );
  }

  // Authenticated but store not created yet -> Onboarding
  if (!userProfile || !tenant) {
    return (
      <AuthOnboarding
        mode="onboarding"
        selectedPlanId={selectedPlanId}
        plans={plans}
        onBack={() => setShowAuth(false)}
        onComplete={() => setActiveView('tutorial')}
      />
    );
  }

  // Subscription expired notice while keeping data & renewal panel accessible
  const isBlockedStatus =
    tenant.subscriptionStatus === 'expired' || tenant.subscriptionStatus === 'suspended';

  const renderActiveView = () => {
    if (isBlockedStatus && activeView !== 'subscription' && activeView !== 'superadmin') {
      return (
        <div className="max-w-xl mx-auto mt-10 p-8 rounded-2xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800 space-y-4 text-center">
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            {tenant.subscriptionStatus === 'suspended' ? 'Comercio suspendido' : 'Suscripción vencida'}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Todos tus productos, ventas, clientes y cuentas corrientes siguen guardados de forma segura. Renová tu plan para recuperar el acceso completo de inmediato.
          </p>
          <button
            onClick={() => setActiveView('subscription')}
            className="px-6 py-3 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer"
          >
            Ir al panel de suscripción y pagar
          </button>
        </div>
      );
    }

    switch (activeView) {
      case 'dashboard':
        return <DashboardView />;
      case 'pos':
        return <PosView />;
      case 'products':
        return <ProductsView />;
      case 'locations':
        return <LocationsView />;
      case 'inventory':
        return <InventoryView />;
      case 'registers':
        return <RegistersView />;
      case 'display':
        return <CustomerDisplayView />;
      case 'customers':
        return <CustomersView />;
      case 'suppliers':
        return <SuppliersView />;
      case 'quotations':
        return <QuotationsView />;
      case 'pricelists':
        return <PriceListsView />;
      case 'reports':
        return <ReportsView />;
      case 'employees':
        return <EmployeesView />;
      case 'subscription':
        return <SubscriptionView />;
      case 'settings':
        return <SettingsView />;
      case 'tutorial':
        return <TutorialView />;
      case 'superadmin':
        return <SuperadminView />;
      default:
        return <DashboardView />;
    }
  };

  return <AppShell>{renderActiveView()}</AppShell>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainRouter />
      <ToastContainer />
    </ErrorBoundary>
  );
}
