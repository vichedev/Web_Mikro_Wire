import { useState } from "react";
import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import Stepper from "./components/Stepper";
import ThemeToggle from "./components/ThemeToggle";
import StepTunnel from "./components/steps/StepTunnel";
import StepRouters from "./components/steps/StepRouters";
import StepKeys from "./components/steps/StepKeys";
import StepScripts from "./components/steps/StepScripts";
import MapBubble from "./components/MapBubble";
import { Button, ConfirmButton, Eyebrow, Panel } from "./components/ui";
import { useSiteLink } from "./hooks/useSiteLink";
import { useTheme } from "./hooks/useTheme";
import { clearSession, usePersistentState } from "./hooks/useSessionState";
import { ifaceOf, transitNetOf } from "./lib/site";
import { ROLE_LABEL, connectionRole } from "./lib/tunnel";

const STEPS = [
  {
    id: "tunnel",
    title: "Túnel",
    desc: "Interfaz y red interna",
    intro: "El nombre de la interfaz y la red interna que usarán los routers para hablar entre sí. Ya vienen rellenados: normalmente basta con continuar.",
  },
  {
    id: "routers",
    title: "Routers",
    desc: "IP pública, LAN y puerto",
    intro: "Describe cada router. El primero es el servidor; los demás son clientes que dependen de él. Añade los que necesites.",
  },
  {
    id: "keys",
    title: "Revisión y claves",
    desc: "Llaves y PSK automáticas",
    intro: "Revisa lo que se va a configurar. Las llaves y la Preshared Key de cada enlace se generan solas.",
  },
  {
    id: "scripts",
    title: "Scripts",
    desc: "Uno por router",
    intro: "Un script por router, listo para pegar en New Terminal. Sigue el orden indicado.",
  },
];

function App() {
  const { theme, toggleTheme } = useTheme();
  const actions = useSiteLink();
  const { link, report } = actions;
  const [storedStep, setStep] = usePersistentState("step-v1", 0);
  const [selectedId, setSelectedId] = useState(null);
  const selected = link.sites.find((s) => s.id === selectedId) ?? link.sites[0];

  // Hasta dónde se puede avanzar: cada paso exige que los anteriores estén bien.
  const maxReachable = report.tunnelErrors.length
    ? 0
    : report.deviceErrors.length
      ? 1
      : report.keyErrors.length
        ? 2
        : 3;
  const step = Math.min(Math.max(0, storedStep), maxReachable);
  const blockers = [report.tunnelErrors, report.deviceErrors, report.keyErrors][step] ?? [];
  const last = step === STEPS.length - 1;

  const go = (i) => {
    setStep(i);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Al tocar un router en el mapa se selecciona y, si está a la vista, se muestra su ficha.
  const pick = (id) => {
    setSelectedId(id);
    document.getElementById(`router-${id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const reset = () => {
    clearSession();
    window.location.reload();
  };

  return (
    <div className="min-h-screen">
      <div className="aurora" aria-hidden>
        <div className="aurora-grid" />
      </div>

      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 pt-5">
        <div className="flex items-center gap-2.5">
          <Mark />
          <div className="leading-tight">
            <span className="block text-lg font-extrabold tracking-tight text-ink">
              Mikro<span className="text-accent-text">Wire</span>
            </span>
            <span className="block text-[11px] text-mute">VPN WireGuard para MikroTik · RouterOS 7</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ConfirmButton
            quiet
            icon={<RotateCcw size={13} />}
            onConfirm={reset}
            confirmText="Se borran los routers y sus llaves."
          >
            Empezar de cero
          </ConfirmButton>
          <ThemeToggle theme={theme} toggleTheme={toggleTheme} />
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-6 px-5 py-8 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-10">
        <aside className="min-w-0 lg:sticky lg:top-6 lg:self-start">
          <Stepper steps={STEPS} current={step} maxReachable={maxReachable} onGo={go} />
          <Summary link={link} />
        </aside>

        <section className="min-w-0">
          <Panel className="p-5 sm:p-8">
            <div key={step} className="rise">
              <Eyebrow>
                Paso {step + 1} de {STEPS.length}
              </Eyebrow>
              <h1 className="mt-2 text-2xl font-black tracking-tight text-ink sm:text-3xl">
                {STEPS[step].title}
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-mute">{STEPS[step].intro}</p>

              <div className="mt-7">
                {step === 0 && <StepTunnel link={link} actions={actions} />}
                {step === 1 && (
                  <StepRouters link={link} actions={actions} selectedId={selected.id} onSelect={setSelectedId} />
                )}
                {step === 2 && <StepKeys link={link} actions={actions} report={report} theme={theme} />}
                {step === 3 && <StepScripts link={link} site={selected} onSelect={setSelectedId} theme={theme} />}
              </div>
            </div>
          </Panel>

          {/* Navegación */}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button
              size="md"
              icon={<ArrowLeft size={16} />}
              onClick={() => go(step - 1)}
              disabled={step === 0}
            >
              Atrás
            </Button>
            {!last && (
              <Button
                size="md"
                variant="primary"
                className="ml-auto"
                onClick={() => go(step + 1)}
                disabled={blockers.length > 0}
              >
                Continuar: {STEPS[step + 1].title}
                <ArrowRight size={16} />
              </Button>
            )}
          </div>
          {!last && blockers.length > 0 && (
            <p className="mt-3 text-right text-xs text-warn">
              Para continuar: {blockers[0]}
              {blockers.length > 1 && ` (y ${blockers.length - 1} más)`}
            </p>
          )}
        </section>
      </main>

      <MapBubble
        link={link}
        theme={theme}
        selectedId={selected.id}
        onSelect={pick}
        onAdd={actions.addSite}
        onRemove={actions.removeSite}
      />

      <footer className="pb-28 text-center text-xs font-medium text-mute">
        Las llaves se generan y se quedan en tu navegador · InigualitySof - MAAT
      </footer>
    </div>
  );
}

// Resumen siempre a la vista (solo escritorio).
const Summary = ({ link }) => (
  <div className="mt-6 hidden rounded-2xl border border-line bg-raised/30 p-4 text-xs lg:block">
    <p className="mb-3 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-mute">Tu enlace</p>
    <dl className="space-y-2">
      <div>
        <dt className="text-mute">Interfaz</dt>
        <dd className="font-mono text-ink">{ifaceOf(link)}</dd>
      </div>
      <div>
        <dt className="text-mute">Red del túnel</dt>
        <dd className="font-mono text-ink">{transitNetOf(link) || "—"}</dd>
      </div>
      <div>
        <dt className="text-mute">Routers</dt>
        <dd>
          <ul className="mt-1 space-y-1">
            {link.sites.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2">
                <span className="truncate font-semibold text-ink">{s.name || "—"}</span>
                <span className="shrink-0 font-mono text-[10px] uppercase text-mute">
                  {ROLE_LABEL[connectionRole(link, s)]}
                </span>
              </li>
            ))}
          </ul>
        </dd>
      </div>
    </dl>
  </div>
);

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
