import {
  Building2,
  Crown,
  Dices,
  Globe,
  KeyRound,
  Network,
  PlusCircle,
  RefreshCw,
  Router,
  ShieldOff,
  Trash2,
} from "lucide-react";
import {
  DraftInput,
  Field,
  IconButton,
  ReadOnly,
  RouterTile,
  SectionTitle,
  Select,
  SmallButton,
  TextInput,
  Toggle,
} from "./ui";
import {
  TOPO_HUB,
  TOPO_PTP,
  isHubSite,
  isReachable,
  roleOf,
  siteFieldIssues,
  tunnelCidrOf,
} from "../lib/site";
import { useConfirm } from "../hooks/useConfirm";
import RouterScan from "./RouterScan";
import HelpButton from "./help/HelpButton";

const SitesPanel = ({ link, actions }) => {
  const confirm = useConfirm();
  const isPtp = link.topology === TOPO_PTP;

  const chooseTopology = async (topology) => {
    if (topology === TOPO_PTP && link.sites.length > 2) {
      const dropped = link.sites.slice(2).map((s) => s.name).join(", ");
      const ok = await confirm({
        tone: "warning",
        icon: <Network size={22} />,
        title: "¿Pasar a punto a punto?",
        description: (
          <p>
            Un enlace punto a punto tiene solo 2 sedes. Se eliminarán:{" "}
            <strong>{dropped}</strong>.
          </p>
        ),
        confirmLabel: "Cambiar topología",
      });
      if (!ok) return;
    }
    actions.setTopology(topology);
  };

  return (
    <div className="space-y-12">
      <section>
        <SectionTitle index="A" title="Topología" right={<HelpButton topic="topology" />} />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <TopologyCard
            active={isPtp}
            onClick={() => chooseTopology(TOPO_PTP)}
            icon={<Network size={20} />}
            title="Punto a punto"
            desc="Dos MikroTik unidos directamente. Por ejemplo, oficina ↔ bodega."
            diagram={<MiniPtp />}
          />
          <TopologyCard
            active={!isPtp}
            onClick={() => chooseTopology(TOPO_HUB)}
            icon={<Building2 size={20} />}
            title="Central + sucursales"
            desc="Una sede central con IP pública y N sucursales que se conectan a ella."
            diagram={<MiniHub />}
          />
        </div>
      </section>

      <section className="space-y-6">
        <SectionTitle
          index="B"
          title={`Sedes (${link.sites.length})`}
          right={
            !isPtp && (
              <SmallButton icon={<PlusCircle size={14} />} tone="cyan" onClick={actions.addSite}>
                Añadir sucursal
              </SmallButton>
            )
          }
        />
        {link.sites.map((site) => (
          <SiteCard key={site.id} link={link} site={site} actions={actions} />
        ))}
      </section>
    </div>
  );
};

const SiteCard = ({ link, site, actions }) => {
  const confirm = useConfirm();
  const issues = siteFieldIssues(link, site);
  const reachable = isReachable(site);
  const isHub = link.topology === TOPO_HUB && isHubSite(link, site);
  const canRemove = link.topology === TOPO_HUB && !isHub && link.sites.length > 2;
  const set = (field) => (value) => actions.updateSite(site.id, { [field]: value });

  const confirmRegenerate = async () => {
    const ok = await confirm({
      tone: "warning",
      icon: <RefreshCw size={22} />,
      title: `¿Regenerar las llaves de ${site.name}?`,
      description: (
        <p>
          Si el enlace ya está desplegado, se cortará hasta que vuelvas a pegar el
          script en <strong>{site.name}</strong> y en las sedes con las que conecta.
        </p>
      ),
      confirmLabel: "Regenerar llaves",
    });
    if (ok) actions.regenerateKeys(site.id);
  };

  const confirmRemove = async () => {
    const ok = await confirm({
      tone: "danger",
      icon: <Trash2 size={22} />,
      title: `¿Eliminar ${site.name}?`,
      description: (
        <p>
          Se borran la sede y sus llaves. Vuelve a pegar el script de la central
          para quitarla también del router.
        </p>
      ),
      confirmLabel: "Eliminar sede",
    });
    if (ok) actions.removeSite(site.id);
  };

  return (
    <article
      id={`site-${site.id}`}
      className={`rounded-3xl border p-5 md:p-7 scroll-mt-6 ${
        isHub
          ? "border-cyan-500/40 bg-cyan-500/5"
          : "border-slate-200 dark:border-white/10 bg-white/60 dark:bg-slate-950/30"
      }`}
    >
      <header className="flex items-center gap-4 mb-7 flex-wrap">
        <RouterTile
          size="sm"
          icon={
            <>
              <Router size={18} />
              <span
                className={`absolute -right-1 -bottom-1 w-4 h-4 rounded-full flex items-center justify-center ring-2 ring-white dark:ring-slate-900 text-white ${
                  reachable ? "bg-emerald-500" : "bg-slate-400"
                }`}
              >
                {reachable ? <Globe size={9} /> : <ShieldOff size={9} />}
              </span>
            </>
          }
        />
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-700 dark:text-cyan-300 flex items-center gap-1">
            {isHub && <Crown size={10} />}
            {roleOf(link, site)}
          </p>
          <h4 className="font-black text-xl text-slate-900 dark:text-white truncate">
            {site.name || "Sin nombre"}
          </h4>
        </div>
        <div className="ml-auto flex items-center gap-2 flex-wrap">
          {link.topology === TOPO_HUB && !isHub && (
            <SmallButton
              icon={<Crown size={14} />}
              onClick={() => actions.makeHub(site.id)}
              title="La central es la sede a la que se conectan las demás"
            >
              Hacer central
            </SmallButton>
          )}
          <SmallButton icon={<RefreshCw size={14} />} onClick={confirmRegenerate}>
            Regenerar llaves
          </SmallButton>
          {canRemove && (
            <SmallButton icon={<Trash2 size={14} />} tone="rose" onClick={confirmRemove}>
              Eliminar
            </SmallButton>
          )}
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
        <RouterScan link={link} site={site} actions={actions} />

        <Field label="Nombre de la sede" error={issues.name}>
          <DraftInput
            value={site.name}
            onChange={set("name")}
            invalid={!!issues.name}
            placeholder="Quito"
          />
        </Field>

        <Field
          label="LAN de esta sede"
          help={<HelpButton topic="lan" label="¿Qué pongo aquí?" />}
          error={issues.lans}
          hint="La red de los equipos de esta oficina. Ej: 192.168.10.0/24"
        >
          <TextInput
            mono
            value={site.lans}
            onChange={set("lans")}
            invalid={!!issues.lans}
            placeholder="192.168.10.0/24"
          />
        </Field>

        <Field
          label="IP pública o dominio"
          help={<HelpButton topic="publicHost" />}
          error={issues.publicHost}
          hint={
            reachable
              ? "Las otras sedes se conectarán a esta dirección."
              : "Vacío = detrás de NAT/CGNAT. Esta sede iniciará la conexión hacia las otras."
          }
        >
          <TextInput
            mono
            value={site.publicHost}
            onChange={(v) => set("publicHost")(v.trim())}
            invalid={!!issues.publicHost}
            placeholder="200.1.2.3 o xxxx.sn.mynetname.net"
          />
        </Field>

        <Field
          label="Puerto de escucha (UDP)"
          help={<HelpButton topic="port" />}
          error={issues.port}
          hint={
            reachable
              ? "Se abre en la WAN. Si hay un módem delante, haz port-forward de este puerto."
              : "No se abre en el firewall: esta sede solo inicia conexiones."
          }
        >
          <div className="flex gap-2">
            <div className="flex-1">
              <TextInput
                mono
                value={site.port}
                onChange={(v) => set("port")(v.replace(/\D/g, ""))}
                invalid={!!issues.port}
                inputMode="numeric"
              />
            </div>
            <IconButton
              onClick={() => actions.randomizeSitePort(site.id)}
              title="Generar puerto aleatorio"
            >
              <Dices size={18} />
            </IconButton>
          </div>
        </Field>

        {reachable && (
          <>
            <Field label="Entrada WAN" help={<HelpButton topic="wan" />}>
              <Select
                value={site.wanType}
                onChange={(v) =>
                  actions.updateSite(site.id, {
                    wanType: v,
                    wan: v === "list" ? "WAN" : "ether1",
                  })
                }
                options={[
                  { label: "Lista de interfaces", value: "list" },
                  { label: "Interfaz", value: "interface" },
                ]}
              />
            </Field>
            <Field
              label={site.wanType === "list" ? "Nombre de la lista" : "Interfaz WAN"}
              error={issues.wan}
              hint={
                site.wanType === "list"
                  ? "La configuración por defecto de MikroTik ya trae la lista WAN."
                  : "Ej: ether1, pppoe-out1, sfp1."
              }
            >
              <TextInput
                mono
                value={site.wan}
                onChange={(v) => set("wan")(v.trim())}
                invalid={!!issues.wan}
                placeholder={site.wanType === "list" ? "WAN" : "ether1"}
              />
            </Field>
          </>
        )}

        <Field
          label="IP en el túnel"
          help={<HelpButton topic="tunnelIp" />}
          plain
          hint="Se asigna sola desde la red de tránsito (pestaña Túnel). El script la pone en una interfaz NUEVA: no cambia ninguna IP que ya tengas."
        >
          <ReadOnly>{site.tunnelIp ? tunnelCidrOf(link, site) : "Sin IP libre"}</ReadOnly>
        </Field>

        <Field label="Clave pública" plain error={issues.keys}>
          <ReadOnly>
            <span className="flex items-center gap-2">
              <KeyRound size={14} className="shrink-0" />
              <span className="text-xs">{site.publicKey}</span>
            </span>
          </ReadOnly>
        </Field>

        <div className="md:col-span-2">
          <Toggle
            checked={!!site.allowMgmt}
            onChange={(e) => set("allowMgmt")(e.target.checked)}
            title="Permitir administrar este router desde las otras sedes"
            help={<HelpButton topic="mgmt" />}
            desc="Winbox, SSH, WebFig… desde las LAN remotas. Desactivado, solo se permite el ping por el túnel."
          />
        </div>
      </div>
    </article>
  );
};

const TopologyCard = ({ active, onClick, icon, title, desc, diagram }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={`text-left rounded-2xl border p-5 flex gap-5 items-center transition-all ${
      active
        ? "border-cyan-500 bg-cyan-500/5 ring-4 ring-cyan-500/10"
        : "border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20"
    }`}
  >
    <span className="flex-1">
      <span
        className={`flex items-center gap-2 font-bold mb-1 ${
          active ? "text-cyan-700 dark:text-cyan-300" : "text-slate-800 dark:text-slate-200"
        }`}
      >
        {icon}
        {title}
      </span>
      <span className="block text-sm text-slate-500 dark:text-slate-400">{desc}</span>
    </span>
    <span className={active ? "text-cyan-500" : "text-slate-300 dark:text-slate-600"}>
      {diagram}
    </span>
  </button>
);

// Mini esquemas de cada topología.
const MiniPtp = () => (
  <svg width="84" height="40" viewBox="0 0 84 40" aria-hidden>
    <line x1="14" y1="20" x2="70" y2="20" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" />
    <rect x="2" y="8" width="24" height="24" rx="6" fill="currentColor" />
    <rect x="58" y="8" width="24" height="24" rx="6" fill="currentColor" />
  </svg>
);

const MiniHub = () => (
  <svg width="84" height="56" viewBox="0 0 84 56" aria-hidden>
    {[
      [10, 10],
      [74, 10],
      [10, 46],
      [74, 46],
    ].map(([x, y]) => (
      <g key={`${x}-${y}`}>
        <line x1="42" y1="28" x2={x} y2={y} stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" />
        <rect x={x - 8} y={y - 8} width="16" height="16" rx="4" fill="currentColor" />
      </g>
    ))}
    <rect x="30" y="16" width="24" height="24" rx="6" fill="currentColor" />
  </svg>
);

export default SitesPanel;
