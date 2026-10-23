// Mapa de red del enlace: routers, túneles y la dirección de cada conexión.
// Se dibuja en píxeles reales (no en un viewBox escalado) para que los nodos y
// los paquetes no se deformen en ninguna pantalla.
import { useLayoutEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Crown,
  Globe,
  Lock,
  Pencil,
  Router,
  ShieldOff,
} from "lucide-react";
import { Card, RouterTile, SmallButton } from "./ui";
import {
  TOPO_PTP,
  isReachable,
  lansOf,
  linkDirection,
  peersOf,
  relaysSpokes,
  roleOf,
  siteIssues,
  spokesOf,
  transitNetOf,
  tunnelCidrOf,
} from "../lib/site";

const PAD_X = 90;
const PAD_Y = 80;

function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // ResizeObserver avisa también al empezar a observar.
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

// Punto a punto (o central con una sola sucursal): dos nodos enfrentados.
// Estrella: la central en el centro y las sucursales en una elipse alrededor.
function layout(link, w) {
  const [hub, ...spokes] = link.sites;
  const pos = {};
  if (spokes.length <= 1) {
    const h = 320;
    pos[hub.id] = { x: Math.max(PAD_X, w * 0.2), y: h / 2 };
    if (spokes[0]) pos[spokes[0].id] = { x: Math.min(w - PAD_X, w * 0.8), y: h / 2 };
    return { h, pos };
  }
  const h = Math.round(Math.max(480, Math.min(640, w * 0.62)));
  const cx = w / 2;
  const cy = h / 2;
  pos[hub.id] = { x: cx, y: cy };
  const rx = Math.max(70, cx - PAD_X);
  const ry = cy - PAD_Y;
  const n = spokes.length;
  const start = n % 2 === 0 ? Math.PI : -Math.PI / 2;
  spokes.forEach((s, i) => {
    const a = start + (2 * Math.PI * i) / n;
    pos[s.id] = { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) };
  });
  return { h, pos };
}

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const NetworkMap = ({ link, selectedId, onSelect, onEdit }) => {
  const [ref, w] = useWidth();
  const [hub] = link.sites;
  const spokes = spokesOf(link);
  const selected = link.sites.find((s) => s.id === selectedId) || hub;
  const { h, pos } = w ? layout(link, w) : { h: 320, pos: {} };
  const animate = !prefersReducedMotion();

  const edges = spokes.map((s) => ({ a: hub, b: s, dir: linkDirection(hub, s) }));
  const broken = edges.filter((e) => e.dir.kind === "none").length;
  const nets = link.sites.reduce((n, s) => n + lansOf(s).length, 0);
  const relay = relaysSpokes(link) && spokes.length <= 6;

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-x-6 gap-y-2 flex-wrap px-6 pt-5">
        <Stat label="sedes" value={link.sites.length} />
        <Stat label="túneles" value={edges.length} />
        <Stat label="redes" value={nets} />
        <Stat label="tránsito" value={transitNetOf(link) || "—"} mono />
        {broken > 0 && (
          <span className="ml-auto flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
            <AlertTriangle size={14} /> {broken} túnel{broken > 1 ? "es" : ""} sin IP
            pública en ningún extremo
          </span>
        )}
      </div>

      <div className="grid lg:grid-cols-[1fr_300px]">
        {/* Lienzo */}
        <div
          ref={ref}
          className="relative m-4 rounded-2xl overflow-hidden bg-slate-50 dark:bg-black/30 ring-1 ring-slate-200 dark:ring-white/5"
          style={{ height: h }}
        >
          <div
            aria-hidden
            className="absolute inset-0 text-slate-300 dark:text-white/10"
            style={{
              backgroundImage: "radial-gradient(currentColor 1px, transparent 1px)",
              backgroundSize: "22px 22px",
            }}
          />
          {w > 0 && (
            <>
              <svg width={w} height={h} className="absolute inset-0" aria-hidden>
                {relay &&
                  spokes.flatMap((s, i) =>
                    spokes.slice(i + 1).map((t) => (
                      <path
                        key={`${s.id}-${t.id}`}
                        d={`M ${pos[s.id].x} ${pos[s.id].y} Q ${pos[hub.id].x} ${pos[hub.id].y} ${pos[t.id].x} ${pos[t.id].y}`}
                        fill="none"
                        className="stroke-emerald-500/40"
                        strokeWidth={1.5}
                        strokeDasharray="2 5"
                      />
                    ))
                  )}
                {edges.map((e) => (
                  <TunnelEdge key={e.b.id} edge={e} pos={pos} animate={animate} />
                ))}
              </svg>

              {edges.map((e) => (
                <EdgeLabel key={e.b.id} edge={e} pos={pos} />
              ))}

              {link.sites.map((s) => (
                <MapNode
                  key={s.id}
                  link={link}
                  site={s}
                  at={pos[s.id]}
                  selected={s.id === selected.id}
                  onSelect={onSelect}
                />
              ))}
            </>
          )}
        </div>

        <Inspector link={link} site={selected} onEdit={onEdit} />
      </div>

      <Legend relay={relay} />
    </Card>
  );
};

const Stat = ({ label, value, mono }) => (
  <span className="flex items-baseline gap-1.5">
    <span
      className={`font-bold text-slate-900 dark:text-white ${mono ? "font-mono text-sm" : "text-xl"}`}
    >
      {value}
    </span>
    <span className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
      {label}
    </span>
  </span>
);

const linePath = (p, q) => `M ${p.x} ${p.y} L ${q.x} ${q.y}`;

// Túnel entre dos sedes. Los paquetes viajan de quien inicia hacia quien
// escucha (en ambos sentidos si las dos sedes son alcanzables).
const TunnelEdge = ({ edge, pos, animate }) => {
  const { a, b, dir } = edge;
  const p = pos[a.id];
  const q = pos[b.id];
  if (!p || !q) return null;

  if (dir.kind === "none") {
    return (
      <path
        d={linePath(p, q)}
        fill="none"
        className="stroke-rose-500"
        strokeWidth={2}
        strokeDasharray="6 6"
      />
    );
  }

  const forward = dir.kind === "to-a" ? linePath(q, p) : linePath(p, q);
  const backward = dir.kind === "to-a" ? linePath(p, q) : linePath(q, p);
  const flows = dir.kind === "both" ? [forward, backward] : [forward];

  return (
    <g>
      <path d={forward} fill="none" className="stroke-cyan-500/15" strokeWidth={12} strokeLinecap="round" />
      <path d={forward} fill="none" className="stroke-cyan-500" strokeWidth={1.5} strokeDasharray="6 6">
        {animate && (
          <animate attributeName="stroke-dashoffset" from="12" to="0" dur="0.8s" repeatCount="indefinite" />
        )}
      </path>
      {animate &&
        flows.flatMap((d, k) =>
          [0, 1].map((i) => (
            <circle
              key={`${k}-${i}`}
              r={4}
              className={k === 0 ? "fill-cyan-400" : "fill-emerald-400"}
              style={{ filter: `drop-shadow(0 0 5px ${k === 0 ? "#22d3ee" : "#34d399"})` }}
            >
              <animateMotion
                dur="2.4s"
                begin={`-${i * 1.2 + k * 0.6}s`}
                repeatCount="indefinite"
                path={d}
              />
            </circle>
          ))
        )}
    </g>
  );
};

const EdgeLabel = ({ edge, pos }) => {
  const { a, b, dir } = edge;
  const p = pos[a.id];
  const q = pos[b.id];
  if (!p || !q) return null;
  const x = (p.x + q.x) / 2;
  const y = (p.y + q.y) / 2;

  const content =
    dir.kind === "none" ? (
      <span className="text-rose-600 dark:text-rose-400 flex items-center gap-1">
        <AlertTriangle size={11} /> sin IP pública
      </span>
    ) : dir.kind === "both" ? (
      <span className="flex items-center gap-1">
        <ArrowLeftRight size={11} /> ambos
      </span>
    ) : (
      <span className="flex items-center gap-1">
        <Lock size={10} /> UDP {dir.to.port}
      </span>
    );

  const title =
    dir.kind === "none"
      ? `Ni ${a.name} ni ${b.name} son alcanzables desde Internet`
      : dir.kind === "both"
        ? `${a.name} y ${b.name} son alcanzables: cualquiera puede iniciar`
        : `${dir.from.name} inicia la conexión hacia ${dir.to.name} (${dir.to.publicHost.trim()}:${dir.to.port})`;

  return (
    <span
      title={title}
      style={{ left: x, top: y }}
      className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[10px] font-bold font-mono px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 ring-1 ring-cyan-500/30 text-cyan-700 dark:text-cyan-300 shadow-sm"
    >
      {content}
    </span>
  );
};

const MapNode = ({ link, site, at, selected, onSelect }) => {
  if (!at) return null;
  const central = link.topology !== TOPO_PTP && site.id === link.sites[0].id;
  const lans = lansOf(site);
  const hasIssues = siteIssues(link, site).length > 0;
  const ring = selected
    ? "ring-4 ring-cyan-400/70"
    : hasIssues
      ? "ring-4 ring-rose-400/60"
      : "";

  return (
    <button
      type="button"
      onClick={() => onSelect(site.id)}
      style={{ left: at.x, top: at.y }}
      className="absolute -translate-x-1/2 -translate-y-1/2 w-36 flex flex-col items-center text-center group"
    >
      {central && (
        <span className="mb-1 flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.2em] text-cyan-700 dark:text-cyan-300">
          <Crown size={10} /> central
        </span>
      )}
      <RouterTile
        size={central ? "lg" : "md"}
        ring={`${ring} group-hover:scale-105 transition-transform`}
        icon={
          <>
            <Router size={central ? 28 : 24} />
            <span
              className={`absolute -right-1.5 -bottom-1.5 w-5 h-5 rounded-full flex items-center justify-center ring-2 ring-slate-50 dark:ring-slate-950 ${
                isReachable(site) ? "bg-emerald-500 text-white" : "bg-slate-400 text-white"
              }`}
              title={isReachable(site) ? "Con IP pública" : "Detrás de NAT"}
            >
              {isReachable(site) ? <Globe size={11} /> : <ShieldOff size={11} />}
            </span>
          </>
        }
      />
      <span className="mt-2 px-1.5 rounded-md bg-slate-50/90 dark:bg-slate-950/80 font-bold text-sm text-slate-900 dark:text-white truncate max-w-full">
        {site.name || "Sin nombre"}
      </span>
      <span className="px-1.5 rounded-md bg-slate-50/90 dark:bg-slate-950/80 font-mono text-[11px] text-cyan-700 dark:text-cyan-400">
        {site.tunnelIp || "—"}
      </span>
      <span className="px-1.5 rounded-md bg-slate-50/90 dark:bg-slate-950/80 font-mono text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-full">
        {lans.length ? lans[0] + (lans.length > 1 ? ` +${lans.length - 1}` : "") : "sin LAN"}
      </span>
    </button>
  );
};

// Ficha de la sede seleccionada en el mapa.
const Inspector = ({ link, site, onEdit }) => {
  const peers = peersOf(link, site);
  const lans = lansOf(site);
  const issues = siteIssues(link, site);
  return (
    <aside className="m-4 lg:ml-0 rounded-2xl ring-1 ring-slate-200 dark:ring-white/5 bg-white dark:bg-slate-950/40 p-5 flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <RouterTile size="sm" icon={<Router size={18} />} />
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-700 dark:text-cyan-300">
            {roleOf(link, site)}
          </p>
          <p className="font-bold text-slate-900 dark:text-white truncate">
            {site.name || "Sin nombre"}
          </p>
        </div>
      </div>

      <dl className="space-y-2 text-xs">
        <Detail label="Túnel" value={site.tunnelIp ? tunnelCidrOf(link, site) : "—"} />
        <Detail label="LAN" value={lans.length ? lans.join(", ") : "—"} />
        <Detail
          label="WAN"
          value={
            isReachable(site)
              ? `${site.publicHost.trim()}:${site.port}`
              : "detrás de NAT (inicia)"
          }
        />
      </dl>

      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 mb-2">
          Conecta con
        </p>
        <ul className="space-y-2">
          {peers.map((p) => (
            <li key={p.remote.id} className="text-xs">
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                → {p.remote.name}
                <span className="font-normal text-slate-500 dark:text-slate-400">
                  {" "}
                  · {p.endpoint ? `marca a ${p.endpoint.host}` : "espera su conexión"}
                </span>
              </p>
              {p.routes.length > 0 && (
                <p className="font-mono text-[11px] text-cyan-700 dark:text-cyan-400 break-all">
                  {p.routes.join(", ")}
                </p>
              )}
            </li>
          ))}
        </ul>
      </div>

      {issues.length > 0 && (
        <ul className="text-xs text-rose-600 dark:text-rose-400 space-y-1">
          {issues.map((i) => (
            <li key={i} className="flex gap-1.5">
              <AlertTriangle size={12} className="mt-0.5 shrink-0" /> {i}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto">
        <SmallButton icon={<Pencil size={13} />} onClick={() => onEdit(site.id)}>
          Editar sede
        </SmallButton>
      </div>
    </aside>
  );
};

const Detail = ({ label, value }) => (
  <div className="flex gap-3">
    <dt className="w-12 shrink-0 text-slate-400">{label}</dt>
    <dd className="font-mono text-slate-700 dark:text-slate-200 break-all">{value}</dd>
  </div>
);

const Legend = ({ relay }) => (
  <div className="flex flex-wrap gap-x-6 gap-y-2 px-6 pb-5 text-[11px] text-slate-500 dark:text-slate-400">
    <span className="flex items-center gap-2">
      <span className="w-6 border-t-2 border-dashed border-cyan-500" /> túnel (los paquetes van de
      quien inicia a quien escucha)
    </span>
    {relay && (
      <span className="flex items-center gap-2">
        <span className="w-6 border-t-2 border-dotted border-emerald-500/60" /> sucursal ↔
        sucursal vía central
      </span>
    )}
    <span className="flex items-center gap-2">
      <span className="w-6 border-t-2 border-dashed border-rose-500" /> sin IP pública en ningún
      extremo
    </span>
    <span className="flex items-center gap-1.5">
      <Globe size={12} className="text-emerald-500" /> IP pública
      <ShieldOff size={12} className="ml-2 text-slate-400" /> detrás de NAT
    </span>
  </div>
);

export default NetworkMap;
