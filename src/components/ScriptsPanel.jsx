import { AlertTriangle, Download, ListOrdered } from "lucide-react";
import { Callout, CodeBlock, IssueList, SectionTitle, SmallButton } from "./ui";
import { usePersistentState } from "../hooks/useSessionState";
import {
  ifaceOf,
  isReachable,
  lansOf,
  peersOf,
  roleOf,
  tunnelCidrOf,
} from "../lib/site";
import {
  buildCheckScript,
  buildInstallScript,
  buildUninstallScript,
  buildVerifyScript,
  downloadText,
  rscFileName,
} from "../lib/output";

const VIEWS = [
  { id: "check", label: "1. Comprobar" },
  { id: "install", label: "2. Instalar" },
  { id: "verify", label: "3. Verificar" },
  { id: "uninstall", label: "Desinstalar" },
];

const VIEW_HELP = {
  check: {
    tone: "cyan",
    title: "Solo lee: no cambia nada en el router",
    text: "Revisa que no exista ya una interfaz con este nombre, que el puerto esté libre, que la red de tránsito y las LAN remotas no choquen con ninguna ruta del router, y que exista la WAN. Ejecútalo primero en cada sede: debe terminar con \"OK: sin conflictos\".",
  },
  install: {
    tone: "cyan",
    title: "Instalación protegida",
    text: "El script repite las mismas comprobaciones antes de tocar nada. Si encuentra un choque, muestra CONFLICTO y termina con \"ABORTADO: no se ha cambiado nada\". Solo añade elementos nuevos (interfaz, rutas, reglas): no modifica ni borra tu configuración actual.",
  },
  verify: {
    tone: "cyan",
    title: "Comprueba que el enlace levantó",
    text: "Ejecútalo después de instalar en las dos puntas. Solo lee.",
  },
  uninstall: {
    tone: "rose",
    title: "Desinstalar",
    text: null,
  },
};

const ScriptsPanel = ({ link, report }) => {
  const [selectedId, setSelectedId] = usePersistentState("s2sScriptSite", link.sites[0].id);
  const [storedView, setView] = usePersistentState("s2sScriptView", "check");
  const view = VIEWS.some((v) => v.id === storedView) ? storedView : "check";
  const site = link.sites.find((s) => s.id === selectedId) || link.sites[0];
  const { errors, warnings } = report;
  const iface = ifaceOf(link);

  // Primero las sedes que escuchan, luego las que inician: así el primer
  // handshake ya encuentra al otro lado listo.
  const order = [...link.sites].sort((a, b) => isReachable(b) - isReachable(a));

  const downloadAll = () =>
    link.sites.forEach((s, i) =>
      // Un pequeño intervalo evita que el navegador bloquee descargas seguidas.
      setTimeout(
        () => downloadText(rscFileName(link, s), buildInstallScript(link, s)),
        i * 300
      )
    );

  if (errors.length) {
    return (
      <div className="space-y-6">
        <SectionTitle index="A" title="Scripts MikroTik" />
        <Callout tone="rose" icon={<AlertTriangle size={16} />} title="Revisa esto antes de generar">
          <IssueList items={errors} />
        </Callout>
      </div>
    );
  }

  const code =
    view === "uninstall"
      ? buildUninstallScript(link)
      : view === "verify"
        ? buildVerifyScript(link, site)
        : view === "check"
          ? buildCheckScript(link, site)
          : buildInstallScript(link, site);

  return (
    <div className="space-y-6">
      <SectionTitle
        index="A"
        title="Scripts MikroTik"
        right={
          <SmallButton icon={<Download size={14} />} tone="cyan" onClick={downloadAll}>
            Descargar todos (.rsc)
          </SmallButton>
        }
      />

      {warnings.length > 0 && (
        <Callout tone="amber" icon={<AlertTriangle size={16} />} title="Avisos">
          <IssueList items={warnings} />
        </Callout>
      )}

      <Callout icon={<ListOrdered size={16} />} title="Orden de despliegue">
        <ol className="list-decimal list-inside space-y-1">
          <li>
            En <strong>todas</strong> las sedes, ejecuta <strong>Comprobar</strong>{" "}
            (solo lee). Si sale algún CONFLICTO, corrígelo aquí antes de seguir.
          </li>
          {order.map((s) => (
            <li key={s.id}>
              <strong>{s.name}</strong>{" "}
              {isReachable(s) ? "(escucha conexiones)" : "(inicia la conexión)"}: pega
              su script en <em>New Terminal</em> o súbelo y ejecuta{" "}
              <code className="font-mono">/import {rscFileName(link, s)}</code>.
            </li>
          ))}
          <li>
            En cada sede, ejecuta los comandos de <strong>Verificar</strong>: el
            peer debe mostrar un <em>last-handshake</em> reciente.
          </li>
        </ol>
      </Callout>

      {/* Selector de sede */}
      <div className="flex flex-wrap gap-2 p-1.5 rounded-2xl bg-slate-100/70 dark:bg-black/20">
        {link.sites.map((s) => (
          <PillButton key={s.id} active={s.id === site.id} onClick={() => setSelectedId(s.id)}>
            {s.name}
            <span className="ml-1.5 text-[10px] font-semibold uppercase opacity-60">
              {roleOf(link, s)}
            </span>
          </PillButton>
        ))}
      </div>

      <SiteSummary link={link} site={site} />

      <div className="flex items-center gap-2 flex-wrap">
        {VIEWS.map((v) => (
          <PillButton key={v.id} small active={view === v.id} onClick={() => setView(v.id)}>
            {v.label}
          </PillButton>
        ))}
        {view === "install" && (
          <span className="ml-auto">
            <SmallButton
              icon={<Download size={14} />}
              onClick={() =>
                downloadText(rscFileName(link, site), buildInstallScript(link, site))
              }
            >
              {rscFileName(link, site)}
            </SmallButton>
          </span>
        )}
      </div>

      {view !== "uninstall" && (
        <Callout tone={VIEW_HELP[view].tone} title={VIEW_HELP[view].title}>
          {VIEW_HELP[view].text}
        </Callout>
      )}

      {view === "uninstall" && (
        <Callout tone="rose" title="Desinstalar">
          Borra la interfaz <strong className="font-mono">{iface}</strong>, sus
          peers y todas las reglas, rutas y listas con el comentario{" "}
          <code className="font-mono">s2s:{iface}</code>. No toca nada más del
          router. Es el mismo script para todas las sedes.
        </Callout>
      )}

      <CodeBlock
        label={`${site.name} · ${VIEWS.find((v) => v.id === view).label.replace(/^\d\. /, "").toLowerCase()} · ${code.split("\n").length} líneas`}
        code={code}
        prompt={`[admin@${site.name}]`}
        warning={
          view === "install"
            ? `Contiene la private-key de ${site.name}${link.usePsk ? " y las PSK" : ""}. No lo pegues en chats, tickets ni capturas.`
            : undefined
        }
      />
    </div>
  );
};

const SiteSummary = ({ link, site }) => {
  const peers = peersOf(link, site);
  const lans = lansOf(site);
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white/60 dark:bg-slate-950/30 px-5 py-4 text-sm space-y-2">
      <p className="text-slate-700 dark:text-slate-200">
        <strong>{site.name}</strong> usa{" "}
        <code className="font-mono">{tunnelCidrOf(link, site)}</code> en el túnel
        {lans.length > 0 && (
          <>
            {" "}y publica <code className="font-mono">{lans.join(", ")}</code>
          </>
        )}
        .{" "}
        {isReachable(site)
          ? `Escucha en UDP ${site.port} (${site.wan}).`
          : "No abre puertos: inicia la conexión."}
      </p>
      <ul className="space-y-1.5">
        {peers.map((p) => (
          <li
            key={p.remote.id}
            className="flex flex-wrap items-baseline gap-x-2 text-xs text-slate-500 dark:text-slate-400"
          >
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              → {p.remote.name}
            </span>
            <span>
              {p.endpoint
                ? `conecta a ${p.endpoint.host}:${p.endpoint.port}`
                : "espera su conexión"}
            </span>
            {p.routes.length > 0 && (
              <span>
                · rutas <code className="font-mono">{p.routes.join(", ")}</code>
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
};

const PillButton = ({ active, onClick, small, children }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={`${small ? "py-1.5 px-3 text-xs" : "py-2.5 px-4 text-sm"} rounded-xl font-bold transition-all ${
      active
        ? "bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20"
        : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5"
    }`}
  >
    {children}
  </button>
);

export default ScriptsPanel;
