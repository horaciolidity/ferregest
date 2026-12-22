import { ArrowLeft, ArrowRight, CheckCircle2, ExternalLink, RotateCcw } from 'lucide-react';
import { updateTenantSettings } from '../../services/firestoreService';
import { useAppStore } from '../../stores/useAppStore';
import { AppView } from '../../types';
import { TUTORIAL_STEPS } from '../../utils/format';

export function TutorialView() {
  const tenant = useAppStore((s) => s.tenant);
  const setTenant = useAppStore((s) => s.setTenant);
  const setActiveView = useAppStore((s) => s.setActiveView);
  const notify = useAppStore((s) => s.notify);

  if (!tenant) return null;
  const currentStep = Math.min(10, Math.max(1, tenant.tutorialStep || 1));
  const stepData = TUTORIAL_STEPS[currentStep - 1];
  const progressPct = Math.round((currentStep / TUTORIAL_STEPS.length) * 100);

  const goToStep = async (next: number, completed = false) => {
    const clamped = Math.min(10, Math.max(1, next));
    setTenant({ ...tenant, tutorialStep: clamped, tutorialCompleted: completed });
    try {
      await updateTenantSettings(tenant.id, { tutorialStep: clamped, tutorialCompleted: completed });
    } catch {
      // non-fatal
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Tutorial interactivo de bienvenida</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Paso {currentStep} de {TUTORIAL_STEPS.length} · Progreso guardado automáticamente
          </p>
        </div>
        <button
          onClick={() => {
            goToStep(1, false);
            notify('Tutorial reiniciado desde el paso 1.', 'info');
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Repetir tutorial
        </button>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
        <div className="h-full bg-blue-700 transition-all duration-300" style={{ width: `${progressPct}%` }} />
      </div>

      {/* Active Step Card */}
      <div className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
        <div className="text-xs font-mono font-semibold text-blue-700 dark:text-blue-400">
          Paso {stepData.step} de 10
        </div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          {stepData.title}
        </h2>
        <p className="text-slate-600 dark:text-slate-300 text-base leading-relaxed">
          {stepData.description}
        </p>

        <div className="pt-2">
          <button
            onClick={() => setActiveView(stepData.targetView as AppView)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold cursor-pointer"
          >
            Ir a este módulo ahora
            <ExternalLink className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-5 border-t border-slate-200 dark:border-slate-800">
          <button
            disabled={currentStep <= 1}
            onClick={() => goToStep(currentStep - 1)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm disabled:opacity-40 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Anterior
          </button>
          <div className="flex gap-2">
            <button
              onClick={() => {
                goToStep(10, true);
                setActiveView('dashboard');
              }}
              className="px-4 py-2 rounded-lg text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              Omitir
            </button>
            {currentStep < 10 ? (
              <button
                onClick={() => goToStep(currentStep + 1)}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer"
              >
                Siguiente <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={() => {
                  goToStep(10, true);
                  notify('¡Felicitaciones! Completaste la configuración inicial.', 'success');
                  setActiveView('dashboard');
                }}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" /> Finalizar
              </button>
            )}
          </div>
        </div>
      </div>

      {/* All Steps Checklist */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {TUTORIAL_STEPS.map((s) => (
          <button
            key={s.step}
            onClick={() => goToStep(s.step)}
            className={`p-3 rounded-xl border text-left text-xs flex items-center gap-2.5 cursor-pointer ${
              s.step === currentStep
                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/30 font-semibold'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
            }`}
          >
            <span className={`font-mono w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${s.step < currentStep ? 'bg-emerald-600 text-white' : s.step === currentStep ? 'bg-blue-700 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
              {s.step}
            </span>
            <span className="truncate">{s.title}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
