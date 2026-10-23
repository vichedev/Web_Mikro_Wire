import { useState } from "react";
import { BookOpen, LogOut, Network, Pencil, Save } from "lucide-react";
import SitesPanel from "./SitesPanel";
import TunnelPanel from "./TunnelPanel";
import ScriptsPanel from "./ScriptsPanel";
import NetworkMap from "./NetworkMap";
import ThemeToggle from "./ThemeToggle";
import { Card, Eyebrow } from "./ui";
import { usePersistentState, clearSession } from "../hooks/useSessionState";
import { useSiteLink } from "../hooks/useSiteLink";
import { useConfirm } from "../hooks/useConfirm";
import { useManual } from "../hooks/useManual";
import { TOPO_PTP, ifaceOf, siteIssues } from "../lib/site";

const STEPS = [
  { id: "sites", title: "Sedes", desc: "Redes, IP pública y WAN de cada router" },
  { id: "tunnel", title: "Túnel", desc: "Interfaz, red de tránsito y opciones" },
  { id: "scripts", title: "Scripts", desc: "Uno por router, listo para pegar" },
];

const SiteLinkGenerator = ({ onBackToHome, theme, toggleTheme }) => {
  const [storedTab, setActiveTab] = usePersistentState("s2sTab", "sites");
  const activeTab = STEPS.some((s) => s.id === storedTab) ? storedTab : "sites";
  const [selectedId, setSelectedId] = useState(null);

  const actions = useSiteLink();
  const { link, report } = actions;
  const sitesWithIssues = link.sites.filter((s) => siteIssues(link, s).length > 0).length;

  const confirm = useConfirm();
  const openManual = useManual();

  const handleEndSession = async () => {
    const ok = await confirm({
      tone: "danger",
      icon: <LogOut size={22} />,
      title: "¿Terminar la sesión?",
      description: (
        <>
          <p>
            Se borrarán de este navegador las {link.sites.length} sedes y todas sus
            llaves. No se puede deshacer.
          </p>
          <p>Lo que ya pegaste en los MikroTik no se ve afectado.</p>
        </>
      ),
      confirmLabel: "Terminar sesión",
    });
    if (ok) {
      clearSession();
      window.location.reload();
    }
  };

  // "Editar sede" en el mapa: abre su ficha en la pestaña Sedes.
  const editSite = (id) => {
    setSelectedId(id);
    setActiveTab("sites");
    requestAnimationFrame(() =>
      document.getElementById(`site-${id}`)?.scrollIntoView({ behavior: "smooth" })
    );
  };

  const alerts = {
    sites: sitesWithIssues > 0,
    scripts: report.errors.length > 0,
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-white dark:bg-[#020617] text-slate-700 dark:text-slate-200 transition-colors">
      {/* Mismo fondo que la portada */}
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 h-240 text-slate-200 dark:text-white/6 mask-[radial-gradient(ellipse_at_top,black_20%,transparent_70%)]"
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

      <header className="relative z-10 max-w-6xl mx-auto px-6 pt-6 flex items-center justify-between gap-4 flex-wrap">
        <button
          onClick={onBackToHome}
          title="Volver a la portada"
          className="flex items-center gap-2.5"
        >
          <span className="w-9 h-9 rounded-xl bg-slate-900 dark:bg-white flex items-center justify-center">
            <Network size={18} className="text-cyan-400 dark:text-cyan-600" />
          </span>
          <span className="font-black tracking-tight text-slate-900 dark:text-white">
            Mikro<span className="text-cyan-500">Wire</span>
          </span>
        </button>

        <div className="flex items-center gap-3 flex-wrap">
          <span className="hidden sm:flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <Save size={14} /> Guardado en este navegador
          </span>
          <button
            onClick={() => openManual()}
            className="flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors"
          >
            <BookOpen size={16} /> Manual
          </button>
          <ThemeToggle theme={theme} toggleTheme={toggleTheme} />
          <button
            onClick={handleEndSession}
            className="flex items-center gap-2 text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/10 px-3 py-1.5 rounded-full ring-1 ring-rose-200 dark:ring-rose-500/20 transition-colors"
          >
            <LogOut size={14} />
            <span className="text-xs font-semibold">Terminar sesión</span>
          </button>
        </div>
      </header>

      <main className="relative z-10 max-w-6xl mx-auto px-6 py-10 space-y-8">
        {/* Encabezado: nombre del enlace */}
        <section className="animate-fade-in">
          <Eyebrow className="mb-4">
            {link.topology === TOPO_PTP ? "Punto a punto" : "Central + sucursales"} · RouterOS v7
          </Eyebrow>
          <label className="group flex items-center gap-3 max-w-3xl">
            <input
              type="text"
              value={link.name}
              onChange={(e) => actions.setName(e.target.value)}
              placeholder="Nombra tu enlace…"
              spellCheck={false}
              className="w-full bg-transparent text-3xl sm:text-5xl font-black tracking-tight text-slate-900 dark:text-white placeholder-slate-300 dark:placeholder-slate-600 outline-none border-b-4 border-cyan-300/60 dark:border-cyan-500/40 focus:border-cyan-500 pb-1 transition-colors"
            />
            <Pencil size={20} className="shrink-0 text-slate-300 dark:text-slate-600 group-focus-within:text-cyan-500" />
          </label>
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            Interfaz <code className="font-mono text-cyan-700 dark:text-cyan-400">{ifaceOf(link)}</code>{" "}
            en todas las sedes.
          </p>
        </section>

        {/* Mapa */}
        <section className="animate-fade-in-delay">
          <NetworkMap
            link={link}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onEdit={editSite}
          />
        </section>

        {/* Pasos */}
        <section>
          <ol className="grid md:grid-cols-3 gap-px rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-200 dark:bg-white/10 mb-6">
            {STEPS.map((step, i) => {
              const active = activeTab === step.id;
              return (
                <li key={step.id}>
                  <button
                    type="button"
                    onClick={() => setActiveTab(step.id)}
                    aria-pressed={active}
                    className={`relative w-full h-full text-left p-5 flex gap-4 transition-colors ${
                      active
                        ? "bg-cyan-50 dark:bg-cyan-500/10"
                        : "bg-white dark:bg-[#050b1f] hover:bg-slate-50 dark:hover:bg-white/5"
                    }`}
                  >
                    <span
                      className={`font-mono text-sm font-bold pt-0.5 ${
                        active ? "text-cyan-600 dark:text-cyan-400" : "text-slate-400"
                      }`}
                    >
                      0{i + 1}
                    </span>
                    <span>
                      <span className="block font-bold text-slate-900 dark:text-white">
                        {step.title}
                        {step.id === "sites" && (
                          <span className="ml-2 text-xs font-mono px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-300">
                            {link.sites.length}
                          </span>
                        )}
                      </span>
                      <span className="block text-sm text-slate-500 dark:text-slate-400">
                        {step.desc}
                      </span>
                    </span>
                    {alerts[step.id] && (
                      <span
                        className="absolute top-4 right-4 h-2 w-2 rounded-full bg-rose-500"
                        title="Hay datos por revisar"
                      />
                    )}
                    {active && (
                      <span className="absolute inset-x-0 bottom-0 h-0.5 bg-cyan-500" />
                    )}
                  </button>
                </li>
              );
            })}
          </ol>

          <Card className="p-6 md:p-10">
            {activeTab === "sites" && <SitesPanel link={link} actions={actions} />}
            {activeTab === "tunnel" && <TunnelPanel link={link} actions={actions} />}
            {activeTab === "scripts" && <ScriptsPanel link={link} report={report} />}
          </Card>
        </section>
      </main>

      <footer className="relative z-10 pb-8 text-center text-sm font-medium text-slate-500 dark:text-slate-400">
        Las llaves se generan y se quedan en tu navegador ·{" "}
        <span className="font-bold text-slate-700 dark:text-slate-200">InigualitySof - MAAT</span>
      </footer>
    </div>
  );
};

export default SiteLinkGenerator;
