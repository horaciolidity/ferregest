import React, { useState } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { ArrowLeft, LogIn, Moon, ShieldCheck, Store, Sun } from 'lucide-react';
import { BrandLogo } from '../../components/BrandLogo';
import { auth, googleProvider } from '../../config/firebase';
import { registerMerchantAccount } from '../../services/firestoreService';
import { useAppStore } from '../../stores/useAppStore';
import { SubscriptionPlan } from '../../types';
import { formatARS } from '../../utils/format';

interface AuthOnboardingProps {
  mode: 'login' | 'onboarding';
  selectedPlanId: string;
  plans: SubscriptionPlan[];
  onBack: () => void;
  onComplete: () => void;
}

export function AuthOnboarding({
  mode,
  selectedPlanId,
  plans,
  onBack,
  onComplete,
}: AuthOnboardingProps) {
  const userUid = useAppStore((s) => s.userUid);
  const userEmail = useAppStore((s) => s.userEmail);
  const emailVerified = useAppStore((s) => s.emailVerified);
  const setUserProfile = useAppStore((s) => s.setUserProfile);
  const setTenant = useAppStore((s) => s.setTenant);
  const notify = useAppStore((s) => s.notify);
  const theme = useAppStore((s) => s.theme);
  const toggleTheme = useAppStore((s) => s.toggleTheme);

  const [loading, setLoading] = useState(false);
  const [ownerName, setOwnerName] = useState(auth.currentUser?.displayName || '');
  const [storeName, setStoreName] = useState('');
  const [phone, setPhone] = useState('');
  const [planId, setPlanId] = useState(selectedPlanId || 'standard');
  const [errorMsg, setErrorMsg] = useState('');

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      notify('Sesión iniciada correctamente.', 'success');
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        setErrorMsg(
          `Este dominio (${window.location.hostname}) no está autorizado en Firebase Auth. Agregalo en Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg('El navegador bloqueó la ventana emergente de Google. Permití pop-ups para este sitio e intentá de nuevo.');
      } else if (code === 'auth/operation-not-allowed') {
        setErrorMsg('El acceso con Google no está habilitado en Firebase Authentication.');
      } else if (code === 'auth/network-request-failed') {
        setErrorMsg('Error de red al conectar con Google/Firebase. Revisá tu conexión e intentá nuevamente.');
      } else if (code === 'auth/invalid-api-key' || code === 'auth/app-not-authorized') {
        setErrorMsg('La configuración de Firebase no es válida para esta aplicación. Revisá firebase-applet-config.json.');
      } else {
        setErrorMsg(
          code
            ? `No se pudo iniciar sesión con Google (${code}).`
            : 'No se pudo completar el inicio de sesión con Google.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userUid || !userEmail) return;
    if (!ownerName.trim() || !storeName.trim()) {
      setErrorMsg('Completá tu nombre y el nombre comercial de la ferretería.');
      return;
    }
    setErrorMsg('');
    setLoading(true);
    try {
      const { profile, tenant } = await registerMerchantAccount({
        uid: userUid,
        email: userEmail,
        emailVerified,
        ownerName: ownerName.trim(),
        storeName: storeName.trim(),
        phone: phone.trim(),
        planId,
        photoURL: auth.currentUser?.photoURL || '',
      });
      setUserProfile(profile);
      setTenant(tenant);
      notify('¡Tu ferretería ya está lista! Tenés 14 días de prueba gratis.', 'success');
      onComplete();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al registrar tu comercio.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center items-center p-4 sm:p-6">
      <div className="w-full max-w-lg">
        <div className="mb-4 flex items-center justify-between gap-3">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver al inicio
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            {theme === 'dark' ? 'Tema claro' : 'Tema oscuro'}
          </button>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-3 font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              <BrandLogo size="md" />
              <span>{mode === 'login' ? 'Ingresá a FerreGest' : 'Configurá tu ferretería'}</span>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {mode === 'login'
                ? 'Accedé con tu cuenta segura para administrar tus sucursales, cajas e inventario.'
                : `Cuenta conectada: ${userEmail || ''}. Completá los datos iniciales de tu comercio.`}
            </p>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          {mode === 'login' ? (
            <div className="space-y-4">
              <button
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="w-full h-12 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                {loading ? 'Conectando...' : 'Continuar con Google'}
              </button>

              <div className="flex items-start gap-2.5 pt-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
                <span>
                  Autenticación cifrada mediante Firebase Auth. Cada ferretería cuenta con datos estrictamente separados y protegidos.
                </span>
              </div>
            </div>
          ) : (
            <form onSubmit={handleCreateStore} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Nombre del propietario
                </label>
                <input
                  type="text"
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Ej: Horacio Ortiz"
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Nombre de la ferretería
                </label>
                <input
                  type="text"
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="Ej: Ferretería El Tornillo"
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Teléfono / WhatsApp
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Ej: +54 9 11 5555 1234"
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Plan seleccionado (inicia con prueba gratuita)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {plans.filter((p) => p.active).map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => setPlanId(p.id)}
                      className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        planId === p.id
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="font-semibold text-sm text-slate-900 dark:text-white">{p.name}</div>
                      <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 mt-0.5">
                        {formatARS(p.priceArs)} / {p.billingCycle === 'annual' ? '12 meses' : 'mes'}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Store className="w-4 h-4" />
                {loading ? 'Creando comercio...' : 'Crear mi ferretería y comenzar'}
              </button>

              <button
                type="button"
                onClick={() => signOut(auth)}
                className="w-full py-2 text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer"
              >
                Usar otra cuenta de Google
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
