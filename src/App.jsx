import { useEffect, useState } from "react";
import { ArrowLeftRight, GitFork, Server, ServerCog } from "lucide-react";
import ThemeToggle from "./components/ThemeToggle";
import PointToPoint from "./components/modes/PointToPoint";
import Multipoint from "./components/modes/Multipoint";
import DebianMikrotik from "./components/modes/DebianMikrotik";
import DebianDebian from "./components/modes/DebianDebian";
import { useTheme } from "./hooks/useTheme";
import { clearSession } from "./hooks/useSessionState";

const MODES = [
  { id: "ptp", title: "Punto a punto", desc: "MikroTik ↔ MikroTik", icon: ArrowLeftRight, View: PointToPoint },
  { id: "mp", title: "Punto multipunto", desc: "Concentrador y sedes", icon: GitFork, View: Multipoint },
  { id: "mix", title: "Debian ↔ MikroTik", desc: "Debian 13 y RouterOS v7", icon: Server, View: DebianMikrotik },
  { id: "dd", title: "Debian ↔ Debian", desc: "Dos servidores Debian 13", icon: ServerCog, View: DebianDebian },
];

function App() {
  const { theme, toggleTheme } = useTheme();
  const [mode, setMode] = useState("ptp");

  // Nada se guarda en el navegador: se borra lo que dejaron versiones
  // anteriores de la app (incluía llaves privadas).
  useEffect(() => clearSession(), []);

  const go = (id) => {
    setMode(id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen">
      <div className="aurora" aria-hidden>
        <div className="aurora-grid" />
      </div>

      <header className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 pt-5">
        <div className="flex items-center gap-2.5">
          <Mark />
          <div className="leading-tight">
            <span className="block text-lg font-extrabold tracking-tight text-ink">
              Mikro<span className="text-accent-text">Wire</span>
            </span>
            <span className="block text-[11px] text-mute">WireGuard Manager · MikroTik y Debian</span>
          </div>
        </div>
        <ThemeToggle theme={theme} toggleTheme={toggleTheme} />
      </header>

      <main className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] gap-6 px-5 py-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10">
        <aside className="min-w-0 lg:sticky lg:top-6 lg:self-start">
          <p className="mb-3 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-mute">
            Generador de túneles
          </p>
          <nav className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1" aria-label="Modo">
            {MODES.map(({ id, title, desc, icon }) => {
              const Icon = icon;
              const active = id === mode;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => go(id)}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition ${
                    active
                      ? "border-accent bg-accent/10 ring-1 ring-accent/40"
                      : "border-line bg-raised/30 hover:border-accent/60"
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      active ? "bg-accent text-accent-ink" : "bg-raised text-mute"
                    }`}
                  >
                    <Icon size={16} />
                  </span>
                  <span className="min-w-0">
                    <span className={`block text-sm font-bold ${active ? "text-accent-text" : "text-ink"}`}>
                      {title}
                    </span>
                    <span className="block truncate text-xs text-mute">{desc}</span>
                  </span>
                </button>
              );
            })}
          </nav>
          <p className="mt-6 hidden rounded-2xl border border-line bg-raised/30 p-4 text-xs leading-relaxed text-mute lg:block">
            Modo local · sin almacenamiento remoto. Las claves se generan en tu navegador y no se guardan ni se envían
            por Internet.
          </p>
        </aside>

        {/* Todos los modos siguen montados: al cambiar de pestaña no se pierde lo escrito. */}
        <section className="min-w-0">
          {MODES.map((m) => {
            const ModeView = m.View;
            return (
              <div key={m.id} hidden={m.id !== mode} className={m.id === mode ? "rise" : ""}>
                <ModeView />
              </div>
            );
          })}
        </section>
      </main>

      <footer className="pb-10 text-center text-xs font-medium text-mute">
        Las llaves se generan y se quedan en tu navegador · InigualitySof - MAAT
      </footer>
    </div>
  );
}

// Marca: dos nodos unidos por un túnel.
const Mark = () => (
  <svg width="36" height="36" viewBox="0 0 34 34" aria-hidden>
    <rect width="34" height="34" rx="10" fill="var(--ink)" />
    <path d="M9 17h16" stroke="var(--accent)" strokeWidth="2" strokeDasharray="2.5 3" strokeLinecap="round" />
    <circle cx="9" cy="17" r="3.6" fill="var(--accent)" />
    <circle cx="25" cy="17" r="3.6" fill="var(--accent2)" />
  </svg>
);

export default App;
