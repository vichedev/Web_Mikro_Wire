// Paso 4: un script por router, listo para copiar o marcar y pegar en New
// Terminal. Se instala primero en el router que escucha y luego en los demás.
import { useState } from "react";
import { Activity, CheckCircle2, Download, Eraser, ImageDown, ListChecks, Terminal as TerminalIcon } from "lucide-react";
import { Button, Callout, Terminal } from "../ui";
import TunnelData from "../TunnelData";
import TunnelStatus from "../TunnelStatus";
import { ifaceOf, isReachable } from "../../lib/site";
import { ROLE_LABEL, connectionRole } from "../../lib/tunnel";
import { buildInstallScript, buildUninstallScript, downloadText, rscFileName } from "../../lib/output";
import { buildTopologySvg } from "../../lib/topology";
import { downloadPng } from "../../lib/exportImage";

const VIEWS = [
  { id: "script", label: "Script", icon: TerminalIcon },
  { id: "data", label: "Datos", icon: ListChecks },
  { id: "status", label: "Estado", icon: Activity },
  { id: "remove", label: "Quitar", icon: Eraser },
];

const StepScripts = ({ link, site, onSelect, theme }) => {
  const [view, setView] = useState("script");
  // Lo que respondió cada router al comando de estado. No se guarda: el estado
  // de un túnel caduca en minutos y una lectura vieja confundiría.
  const [statuses, setStatuses] = useState({});
  const [done, setDone] = useState({});
  const iface = ifaceOf(link);

  // Primero los que escuchan, para que el primer handshake ya encuentre al otro
  // lado listo.
  const order = [...link.sites].sort((a, b) => isReachable(b) - isReachable(a));
  const position = (s) => order.findIndex((o) => o.id === s.id) + 1;

  const downloadAll = () =>
    link.sites.forEach((s, i) =>
      // Un pequeño intervalo evita que el navegador bloquee descargas seguidas.
      setTimeout(() => downloadText(rscFileName(link, s), buildInstallScript(link, s)), i * 300)
    );

  const body = () => {
    if (view === "data") return <TunnelData link={link} site={site} />;
    if (view === "status")
      return (
        <TunnelStatus
          key={site.id}
          link={link}
          site={site}
          text={statuses[site.id] || ""}
          onChange={(v) => setStatuses((prev) => ({ ...prev, [site.id]: v }))}
        />
      );
    if (view === "remove") {
      const code = buildUninstallScript(link);
      return (
        <div className="space-y-4">
          <Callout tone="bad" title="Desinstalar" icon={<Eraser size={15} />}>
            Borra la interfaz <b className="font-mono">{iface}</b>, sus peers y todo lo que lleve el
            comentario <code className="font-mono">s2s:{iface}</code>. No toca nada más. Es el mismo
            script para todos los routers.
          </Callout>
          <Terminal code={code} title={`${site.name} · quitar · ${code.split("\n").length} líneas`} />
        </div>
      );
    }

    const code = buildInstallScript(link, site);
    return (
      <div className="space-y-4">
        <Terminal
          code={code}
          title={`${site.name} · ${rscFileName(link, site)} · ${code.split("\n").length} líneas`}
          warning={`Lleva la private-key de ${site.name}${link.usePsk ? " y la Preshared Key" : ""}. No lo pegues en chats ni capturas.`}
          tip="Winbox → New Terminal → pega (Ctrl+V) → Enter. Comprueba antes de tocar nada y se detiene si algo choca."
          onDownload={() => downloadText(rscFileName(link, site), code)}
          downloadName={`Descargar ${rscFileName(link, site)}`}
        />
        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-raised/30 px-4 py-3 text-sm font-semibold text-ink">
          <input
            type="checkbox"
            checked={!!done[site.id]}
            onChange={(e) => setDone((prev) => ({ ...prev, [site.id]: e.target.checked }))}
            className="h-4 w-4 cursor-pointer accent-[var(--accent)]"
          />
          Ya lo pegué en {site.name}
        </label>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <Callout
        tone="info"
        title="Orden de instalación"
        icon={<TerminalIcon size={15} />}
      >
        Instala en este orden:{" "}
        {order.map((s, i) => (
          <span key={s.id}>
            {i > 0 && " → "}
            <b className="text-ink">{s.name}</b>
          </span>
        ))}
        . Cuando termines, abre <b className="text-ink">Estado</b> en cada router para ver el handshake.
      </Callout>

      <div className="flex flex-wrap items-center gap-2">
        {link.sites.map((s) => {
          const active = s.id === site.id;
          const role = connectionRole(link, s);
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelect(s.id)}
              aria-pressed={active}
              className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-bold transition ${
                active
                  ? "border-accent bg-accent text-accent-ink"
                  : "border-line bg-raised/50 text-ink hover:border-accent/60"
              }`}
            >
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px] ${
                  active ? "bg-accent-ink/15" : "bg-raised"
                }`}
              >
                {done[s.id] ? <CheckCircle2 size={13} /> : position(s)}
              </span>
              {s.name}
              <span className="font-mono text-[10px] font-bold uppercase opacity-70">
                {ROLE_LABEL[role]}
              </span>
            </button>
          );
        })}
        <span className="ml-auto flex flex-wrap gap-2">
          <Button
            icon={<ImageDown size={13} />}
            onClick={() => downloadPng(`topologia-${iface}.png`, buildTopologySvg(link, { theme }))}
          >
            Topología (PNG)
          </Button>
          <Button icon={<Download size={13} />} onClick={downloadAll}>
            Descargar todos (.rsc)
          </Button>
        </span>
      </div>

      <div className="flex gap-1 rounded-xl bg-raised/60 p-1">
        {VIEWS.map(({ id, label, icon }) => {
          const Icon = icon;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              aria-pressed={view === id}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-bold transition ${
                view === id ? "bg-bg text-ink shadow-sm ring-1 ring-line" : "text-mute hover:text-ink"
              }`}
            >
              <Icon size={14} />
              {label}
            </button>
          );
        })}
      </div>

      {body()}
    </div>
  );
};

export default StepScripts;
