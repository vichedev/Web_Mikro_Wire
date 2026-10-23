import {
  ArrowRight,
  BookOpen,
  Building2,
  Lock,
  Map as MapIcon,
  Network,
  Router,
  Terminal,
} from "lucide-react";
import ThemeToggle from "./ThemeToggle";

const STEPS = [
  {
    icon: <Building2 size={18} />,
    title: "Describe tus sedes",
    desc: "LAN, IP pública o detrás de NAT. Punto a punto o central con sucursales.",
  },
  {
    icon: <MapIcon size={18} />,
    title: "Revisa el mapa",
    desc: "Ves quién inicia cada conexión y se detectan LAN solapadas antes de desplegar.",
  },
  {
    icon: <Terminal size={18} />,
    title: "Pega un script por router",
    desc: "Interfaz, peers, rutas, firewall, NAT y MSS. Con verificación y desinstalación.",
  },
];

const WelcomePage = ({ onGetStarted, onOpenManual, theme, toggleTheme }) => (
  <div className="min-h-screen flex flex-col relative overflow-hidden bg-white dark:bg-[#020617] text-slate-700 dark:text-slate-200 transition-colors">
    {/* Cuadrícula de fondo que se desvanece hacia los bordes */}
    <div
      aria-hidden
      className="absolute inset-0 text-slate-200 dark:text-white/6 mask-[radial-gradient(ellipse_at_center,black_30%,transparent_75%)]"
      style={{
        backgroundImage:
          "linear-gradient(currentColor 1px, transparent 1px), linear-gradient(90deg, currentColor 1px, transparent 1px)",
        backgroundSize: "44px 44px",
      }}
    />
    <div
      aria-hidden
      className="absolute -top-40 right-[-10%] w-180 h-180 rounded-full bg-cyan-300/20 dark:bg-cyan-500/10 blur-[120px]"
    />

    <header className="relative z-10 max-w-6xl w-full mx-auto px-6 pt-6 flex items-center justify-between">
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-slate-900 dark:bg-white flex items-center justify-center">
          <Network size={18} className="text-cyan-400 dark:text-cyan-600" />
        </div>
        <span className="font-black tracking-tight text-slate-900 dark:text-white">
          Mikro<span className="text-cyan-500">Wire</span>
        </span>
      </div>
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenManual}
          className="flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors"
        >
          <BookOpen size={16} /> Manual
        </button>
        <ThemeToggle theme={theme} toggleTheme={toggleTheme} />
      </div>
    </header>

    <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-6 py-12 lg:py-20 grid lg:grid-cols-[1.05fr_1fr] gap-14 items-center">
      {/* Texto */}
      <section className="animate-fade-in">
        <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-700 dark:text-cyan-300 mb-6">
          <span className="h-px w-8 bg-current" />
          WireGuard · RouterOS v7
        </p>
        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.05] text-slate-900 dark:text-white mb-6">
          Une tus sedes MikroTik en{" "}
          <span className="relative whitespace-nowrap">
            <span className="relative z-10">un solo túnel</span>
            <span
              aria-hidden
              className="absolute left-0 right-0 bottom-1 h-3 sm:h-4 bg-cyan-300/60 dark:bg-cyan-500/40 z-0 rounded"
            />
          </span>
          .
        </h1>
        <p className="text-lg text-slate-500 dark:text-slate-400 leading-relaxed max-w-xl mb-10">
          Indica las redes de cada sede y obtén el script exacto para cada router.
          Sin servidores intermedios: las llaves se generan en tu navegador.
        </p>

        <div className="flex flex-wrap items-center gap-5">
          <button
            onClick={onGetStarted}
            className="group inline-flex items-center gap-3 bg-cyan-500 hover:bg-cyan-400 text-slate-950 px-8 py-4 rounded-xl font-bold text-lg transition-all shadow-lg shadow-cyan-500/25 hover:shadow-cyan-400/40"
          >
            Crear enlace
            <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
          </button>
          <button
            onClick={onOpenManual}
            className="inline-flex items-center gap-2 px-5 py-4 rounded-xl font-bold text-slate-700 dark:text-slate-200 ring-1 ring-slate-300 dark:ring-white/15 hover:ring-cyan-500 hover:text-cyan-700 dark:hover:text-cyan-300 transition-all"
          >
            <BookOpen size={18} /> Leer el manual
          </button>
          <span className="w-full flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
            <Lock size={14} /> Nada sale de este navegador
          </span>
        </div>
      </section>

      {/* Ilustración del enlace */}
      <section aria-hidden className="animate-fade-in-delay">
        <div className="rounded-3xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-slate-900/70 backdrop-blur-xl shadow-2xl shadow-slate-900/10 dark:shadow-black/40 overflow-hidden">
          <div className="p-6 sm:p-8">
            <div className="flex items-center justify-between gap-2">
              <RouterNode name="Quito" lan="192.168.10.0/24" ip="10.250.0.1" />
              <Tunnel />
              <RouterNode name="Guayaquil" lan="192.168.20.0/24" ip="10.250.0.2" />
            </div>
            <p className="mt-5 text-center text-[11px] font-mono text-slate-400">
              wg-Quito-GYE · UDP 24493 · keepalive 25s
            </p>
          </div>

          <div className="bg-slate-950 px-5 py-4 font-mono text-[11px] sm:text-xs leading-relaxed text-slate-400 overflow-hidden">
            <div className="flex gap-1.5 mb-3">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500/70" />
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400/70" />
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/70" />
            </div>
            <CodeLine path="/interface/wireguard/add" args='name="wg-Quito-GYE" listen-port=24493' />
            <CodeLine path="/interface/wireguard/peers/add" args="allowed-address=10.250.0.2/32,192.168.20.0/24" />
            <CodeLine path="/ip/route/add" args="dst-address=192.168.20.0/24 gateway=wg-Quito-GYE" />
            <CodeLine path="/ip/firewall/nat/add" args="chain=srcnat out-interface=wg-Quito-GYE action=accept" />
            <p className="text-emerald-400 mt-1">
              [admin@Quito] &gt; <span className="inline-block w-2 h-3.5 align-middle bg-emerald-400 animate-pulse" />
            </p>
          </div>
        </div>
      </section>
    </main>

    {/* Cómo funciona */}
    <section className="relative z-10 max-w-6xl w-full mx-auto px-6 pb-16">
      <ol className="grid md:grid-cols-3 gap-px rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-200 dark:bg-white/10">
        {STEPS.map((step, i) => (
          <li key={step.title} className="bg-white dark:bg-[#050b1f] p-6 flex gap-4">
            <span className="font-mono text-sm font-bold text-cyan-600 dark:text-cyan-400 pt-0.5">
              0{i + 1}
            </span>
            <div>
              <p className="flex items-center gap-2 font-bold text-slate-900 dark:text-white mb-1">
                {step.icon}
                {step.title}
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                {step.desc}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>

    <footer className="relative z-10 pb-8 text-center">
      <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
        Desarrollado por{" "}
        <span className="font-bold text-slate-700 dark:text-slate-200">InigualitySof - MAAT</span>
      </p>
    </footer>
  </div>
);

const RouterNode = ({ name, lan, ip }) => (
  <div className="flex flex-col items-center text-center shrink-0 w-28 sm:w-32">
    <div className="w-14 h-14 rounded-2xl bg-slate-900 dark:bg-slate-800 ring-1 ring-slate-900/10 dark:ring-white/10 flex items-center justify-center mb-3 shadow-lg">
      <Router size={24} className="text-cyan-400" />
    </div>
    <p className="font-bold text-slate-900 dark:text-white text-sm">{name}</p>
    <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{lan}</p>
    <p className="font-mono text-[11px] text-cyan-600 dark:text-cyan-400">{ip}</p>
  </div>
);

// Línea del túnel con paquetes que viajan en ambos sentidos.
const Tunnel = () => (
  <div className="relative flex-1 h-10 -mt-14 mx-1">
    <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-3 rounded-full bg-cyan-500/10 ring-1 ring-cyan-500/30" />
    <div className="absolute inset-x-2 top-1/2 h-px border-t border-dashed border-cyan-500/50" />
    <span className="packet packet-right" />
    <span className="packet packet-right [animation-delay:1.2s]" />
    <span className="packet packet-left [animation-delay:0.6s]" />
    <span className="absolute left-1/2 -translate-x-1/2 -top-3 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-300 bg-white dark:bg-slate-900 px-1.5">
      <Lock size={10} /> WireGuard
    </span>
  </div>
);

const CodeLine = ({ path, args }) => (
  <p className="truncate">
    <span className="text-cyan-300">{path}</span> <span>{args}</span>
  </p>
);

export default WelcomePage;
