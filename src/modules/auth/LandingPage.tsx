import { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  MapPin,
  Menu,
  MessageCircle,
  Moon,
  Smartphone,
  Sun,
  X,
} from 'lucide-react';
import { BrandLogo } from '../../components/BrandLogo';
import { SubscriptionPlan } from '../../types';
import { useAppStore } from '../../stores/useAppStore';
import { buildWhatsAppLink, formatARS } from '../../utils/format';

interface LandingPageProps {
  plans: SubscriptionPlan[];
  onStartAuth: (planId?: string) => void;
}

const HERO_IMG = '/src/assets/images/hero_ferreteria_pos_1797902081761.jpg';
const LOCATIONS_IMG = '/src/assets/images/locations_organizer_1797902083845.jpg';
const MOBILE_IMG = '/src/assets/images/mobile_warehouse_scan_1797902084598.jpg';

const FAQS = [
  {
    q: '¿Cada ferretería tiene sus datos completamente separados?',
    a: 'Sí. Cada comercio opera en un espacio aislado con su propio catálogo, ubicaciones, cajas, clientes, empleados, precios y reportes. Ningún comercio puede visualizar información de otro.',
  },
  {
    q: '¿Qué pasa si vence mi suscripción?',
    a: 'Todos tus productos, ventas, clientes y cuentas corrientes permanecen intactos. Al ingresar se muestra un aviso de vencimiento y el acceso al panel de suscripción para abonar y reactivar la cuenta automáticamente.',
  },
  {
    q: '¿Cómo funciona la búsqueda por ubicaciones físicas?',
    a: 'Podés definir tus propios códigos sin formato rígido: C1, C2, A-01, ESTANTE-4 o DEPOSITO-A. Al buscar cualquier artículo en mostrador o en el celular, ves de inmediato dónde está guardado. Si buscás C1, aparecen todos los productos de ese cajón.',
  },
  {
    q: '¿Se puede usar desde el celular en el depósito o atendiendo en el pasillo?',
    a: 'Sí. FerreGest incluye un modo móvil táctil con navegación inferior, búsqueda rápida por código o ubicación, consulta de stock y venta desde el teléfono.',
  },
  {
    q: '¿Cómo se realizan los cobros con Mercado Pago y facturas ARCA?',
    a: 'Las suscripciones se cobran mediante nuestro servidor seguro con verificación directa de webhooks de Mercado Pago. Además cada ferretería puede cargar sus datos fiscales ARCA y diferenciar tickets internos de comprobantes fiscales.',
  },
];

export function LandingPage({ plans, onStartAuth }: LandingPageProps) {
  const theme = useAppStore((s) => s.theme);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const activePlans = plans.filter((p) => p.active);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-950/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#inicio"
            className="inline-flex items-center gap-2.5 font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            <BrandLogo size="md" />
            FerreGest
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#funciones" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Funciones
            </a>
            <a href="#ubicaciones" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Ubicaciones
            </a>
            <a href="#planes" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Planes
            </a>
            <a href="#preguntas" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Preguntas
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => onStartAuth('standard')}
              className="hidden sm:inline-flex items-center justify-center px-5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Comenzar
            </button>
            <button
              onClick={() => setMobileNavOpen(!mobileNavOpen)}
              aria-label="Abrir menú"
              className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900 cursor-pointer"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileNavOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-4 flex flex-col gap-3">
            <a href="#funciones" onClick={() => setMobileNavOpen(false)} className="py-2 text-sm font-medium">Funciones</a>
            <a href="#ubicaciones" onClick={() => setMobileNavOpen(false)} className="py-2 text-sm font-medium">Ubicaciones</a>
            <a href="#planes" onClick={() => setMobileNavOpen(false)} className="py-2 text-sm font-medium">Planes</a>
            <a href="#preguntas" onClick={() => setMobileNavOpen(false)} className="py-2 text-sm font-medium">Preguntas</a>
            <button
              onClick={toggleTheme}
              className="py-2 flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              {theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
            </button>
            <button
              onClick={() => {
                setMobileNavOpen(false);
                onStartAuth('standard');
              }}
              className="mt-1 w-full h-11 rounded-lg bg-blue-700 text-white text-sm font-medium cursor-pointer"
            >
              Comenzar
            </button>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section id="inicio" className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-14 lg:pt-16 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-medium text-blue-700 dark:text-blue-400">
                Sistema multicomercio y multisucursal · Modo escritorio y móvil
              </p>
              <button
                onClick={toggleTheme}
                aria-label="Cambiar tema claro u oscuro"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                {theme === 'dark' ? 'Tema claro' : 'Tema oscuro'}
              </button>
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.08] [text-wrap:balance]">
              Control total para tu ferretería, desde el mostrador hasta el último cajón.
            </h1>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Vendé rápido con pagos mixtos, encontrá cada tornillo al instante con ubicaciones físicas personalizadas, gestioná múltiples cajas y consultá stock desde el celular.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                onClick={() => onStartAuth('standard')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Crear cuenta gratis
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => onStartAuth()}
                className="inline-flex items-center justify-center px-6 py-3 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-900 text-slate-800 dark:text-slate-100 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Iniciar sesión
              </button>
              <a
                href={buildWhatsAppLink('', 'Hola, quiero información sobre FerreGest para mi ferretería.')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 py-2"
              >
                <MessageCircle className="w-4 h-4" />
                Consultar por WhatsApp
              </a>
            </div>
          </div>

          <div className="lg:col-span-6 relative rounded-2xl overflow-hidden bg-slate-200 dark:bg-slate-800 min-h-[300px] lg:min-h-[420px]">
            <img
              src={HERO_IMG}
              alt="Mostrador moderno de ferretería con punto de venta digital y cajoneras organizadas"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-center justify-between gap-2 text-white text-xs sm:text-sm">
              <span className="font-medium">Listo para miles de artículos y lectores de barras</span>
              <span className="font-mono tabular-nums opacity-90">ARS · 14 días de prueba</span>
            </div>
          </div>
        </div>

        {/* Full-width 4-column summary strip below hero */}
        <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 border-t border-b border-slate-200 dark:border-slate-800 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
          {[
            { value: '14 unidades', label: 'Venta por metro, kg, rollo, caja o unidad con decimales' },
            { value: 'C1 · A-01', label: 'Ubicaciones físicas libres con búsqueda instantánea y QR' },
            { value: 'Multicaja', label: 'Apertura, arqueo y pantalla cliente por cada puesto' },
            { value: 'Móvil y PC', label: 'Interfaz táctil adaptada al mostrador y al depósito' },
          ].map((stat, idx) => (
            <div key={idx} className="py-5 px-4 lg:px-6 space-y-1">
              <div className="font-display text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                {stat.value}
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-snug">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Capabilities Asymmetric Editorial Section */}
      <section id="funciones" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-20">
        <div className="max-w-2xl mb-12 space-y-3">
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
            Diseñado para la operatoria real de una ferretería
          </h2>
          <p className="text-slate-600 dark:text-slate-400 text-base">
            Sin pantallas recargadas ni configuraciones complejas. Todo pensado para atender rápido en mostrador y no perder ventas por falta de orden.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            {
              num: '01.',
              title: 'POS táctil y multicaja',
              body: 'Cobrá con efectivo, transferencia, Mercado Pago, tarjetas, cuenta corriente o pago mixto dividido. Calculá vuelto, suspendé ventas y controlá el arqueo por cada caja.',
            },
            {
              num: '02.',
              title: 'Inventario transaccional',
              body: 'Cada venta descuenta stock de forma atómica para evitar que dos cajas vendan el mismo artículo. Registrá entradas, pérdidas, roturas, devoluciones y compras a proveedores.',
            },
            {
              num: '03.',
              title: 'Clientes y cuentas corrientes',
              body: 'Controlá límites de crédito, ventas fiadas, pagos parciales, saldos a favor y enviá el resumen de cuenta directo por WhatsApp en un clic.',
            },
            {
              num: '04.',
              title: 'Listas de precios y presupuestos',
              body: 'Definí precios Minorista, Mayorista o Constructor, aplicá aumentos masivos con vista previa y convertí presupuestos en ventas sin descontar stock antes de tiempo.',
            },
            {
              num: '05.',
              title: 'Pantalla cliente sincronizada',
              body: 'Conectá un segundo monitor o tablet por caja para mostrar productos, descuentos, total y promociones en tiempo real sin exponer costos ni ganancias.',
            },
            {
              num: '06.',
              title: 'Permisos, reportes y ARCA',
              body: 'Administrá roles de cajero, vendedor o depósito, consultá rentabilidad por categoría y dejá configurados tus datos fiscales para comprobantes electrónicos.',
            },
          ].map((item) => (
            <div
              key={item.num}
              className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5"
            >
              <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">
                {item.num}
              </span>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {item.title}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Spotlight: Physical Locations & Mobile Mode */}
      <section id="ubicaciones" className="bg-white dark:bg-slate-900/60 border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-20 space-y-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-6 rounded-2xl overflow-hidden bg-slate-200 dark:bg-slate-800 aspect-[4/3]">
              <img
                src={LOCATIONS_IMG}
                alt="Cajoneras metálicas organizadas y etiquetadas con tornillería y accesorios de ferretería"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="lg:col-span-6 space-y-5">
              <div className="flex items-center gap-2 text-sm font-medium text-amber-700 dark:text-amber-400">
                <MapPin className="w-4 h-4" />
                Ubicaciones personalizadas
              </div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
                Encontrá cualquier tornillo en dos segundos
              </h2>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                Creá tus propios depósitos, pasillos, estanterías, cajones y bandejas con códigos libres como <span className="font-mono font-semibold text-amber-700 dark:text-amber-400">C1</span>, <span className="font-mono font-semibold text-amber-700 dark:text-amber-400">A-01</span> o <span className="font-mono font-semibold text-amber-700 dark:text-amber-400">ESTANTE-4</span>. Asigná ubicación principal, secundaria y depósito a cada artículo, visualizá el mapa e imprimí etiquetas con código QR.
              </p>
              <div className="pt-2 flex flex-wrap gap-6 text-sm text-slate-700 dark:text-slate-300">
                <span>Búsqueda inversa por cajón</span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                <span>Etiquetas QR imprimibles</span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                <span>Mapa visual de sectores</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-5 lg:order-1 order-2">
              <div className="flex items-center gap-2 text-sm font-medium text-blue-700 dark:text-blue-400">
                <Smartphone className="w-4 h-4" />
                Modo móvil completo
              </div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
                Consultá stock y vendé desde el teléfono en cualquier pasillo
              </h2>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                La interfaz se adapta automáticamente a pantallas táctiles de celular con botones amplios, barra inferior accesible con el pulgar, lectura de códigos y cierre rápido de ventas sin depender de una PC.
              </p>
            </div>
            <div className="lg:col-span-6 rounded-2xl overflow-hidden bg-slate-200 dark:bg-slate-800 aspect-[4/3] lg:order-2 order-1">
              <img
                src={MOBILE_IMG}
                alt="Encargada de ferretería consultando stock con smartphone frente a estantería de cables"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Plans (Dynamic from DB) */}
      <section id="planes" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-20">
        <div className="max-w-2xl mb-12 space-y-3">
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
            Planes claros, sin sorpresas
          </h2>
          <p className="text-slate-600 dark:text-slate-400 text-base">
            Ambos planes incluyen todas las funcionalidades del sistema desde el primer día. Empezás con prueba gratuita y podés cambiar o renovar cuando quieras.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl">
          {activePlans.map((plan) => {
            const isAnnual = plan.billingCycle === 'annual';
            return (
              <div
                key={plan.id}
                className={`p-8 rounded-2xl border flex flex-col justify-between gap-6 ${
                  isAnnual
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-900 dark:border-blue-500/60'
                    : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 text-xs font-medium">
                    <span className={isAnnual ? 'text-blue-300' : 'text-slate-500 dark:text-slate-400'}>
                      {isAnnual ? 'Mejor valor anual' : 'Suscripción mensual'}
                    </span>
                    {plan.promoLabel && (
                      <span className={isAnnual ? 'text-amber-300 font-semibold' : 'text-blue-700 dark:text-blue-400 font-semibold'}>
                        {plan.promoLabel}
                      </span>
                    )}
                  </div>
                  <div>
                    <h3 className="font-display text-2xl font-bold">{plan.name}</h3>
                    <p className={`mt-1 text-sm ${isAnnual ? 'text-slate-300' : 'text-slate-600 dark:text-slate-400'}`}>
                      {plan.description}
                    </p>
                  </div>
                  <div className="pt-2">
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-4xl font-bold tabular-nums">
                        {formatARS(plan.priceArs)}
                      </span>
                      <span className={`text-sm ${isAnnual ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'}`}>
                        {isAnnual ? 'ARS / 12 meses' : 'ARS / mes'}
                      </span>
                    </div>
                    {isAnnual && plan.bonusMonths > 0 && (
                      <p className="mt-1 text-xs text-amber-300 tabular-nums">
                        Equivale a {formatARS(Math.round(plan.priceArs / 12))} por mes ({plan.bonusMonths} meses bonificados)
                      </p>
                    )}
                  </div>

                  <div className={`pt-4 border-t text-xs flex flex-wrap gap-x-4 gap-y-1 tabular-nums ${isAnnual ? 'border-slate-700 text-slate-300' : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'}`}>
                    <span>Hasta {plan.maxBranches} sucursales</span>
                    <span>·</span>
                    <span>{plan.maxRegisters} cajas</span>
                    <span>·</span>
                    <span>{plan.maxEmployees} empleados</span>
                  </div>

                  <ul className={`space-y-2.5 text-sm pt-2 ${isAnnual ? 'text-slate-200' : 'text-slate-700 dark:text-slate-300'}`}>
                    {(plan.features || []).map((f, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <span className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${isAnnual ? 'bg-amber-400' : 'bg-blue-600'}`} />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  onClick={() => onStartAuth(plan.id)}
                  className={`w-full h-12 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                    isAnnual
                      ? 'bg-blue-600 hover:bg-blue-500 text-white'
                      : 'bg-slate-900 hover:bg-slate-800 dark:bg-blue-700 dark:hover:bg-blue-600 text-white'
                  }`}
                >
                  Comenzar con {plan.name}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* FAQ Section */}
      <section id="preguntas" className="max-w-4xl mx-auto px-4 sm:px-6 py-16">
        <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white mb-8">
          Preguntas frecuentes
        </h2>
        <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
          {FAQS.map((item, i) => {
            const isOpen = openFaq === i;
            return (
              <div key={i}>
                <button
                  onClick={() => setOpenFaq(isOpen ? null : i)}
                  className="w-full py-5 flex items-center justify-between gap-4 text-left font-medium text-slate-900 dark:text-white cursor-pointer"
                >
                  <span>{item.q}</span>
                  <ChevronDown className={`w-5 h-5 text-slate-400 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <p className="pb-5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-3xl">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2.5">
            <BrandLogo size="sm" />
            <span className="font-display font-bold text-slate-900 dark:text-white">FerreGest</span>
            <span>·</span>
            <span>Gestión comercial para ferreterías</span>
          </div>
          <div className="flex items-center gap-5">
            <button
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              {theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
            </button>
            <button onClick={() => onStartAuth()} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              Iniciar sesión
            </button>
            <a
              href={buildWhatsAppLink('', 'Hola, quiero probar FerreGest.')}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-900 dark:hover:text-white"
            >
              WhatsApp
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
