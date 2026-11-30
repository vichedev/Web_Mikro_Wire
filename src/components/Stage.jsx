// Mapa en vivo del enlace, en formato compacto (vive dentro de la burbuja). El
// servidor va arriba y los demás debajo. Los paquetes animados van de quien
// INICIA la conexión hacia quien la recibe (acento) y la respuesta vuelve en
// el color secundario. Coordenadas en % del lienzo, así escala solo.
import { useState } from "react";
import { Globe, Router, ShieldOff, X } from "lucide-react";
import { Pill } from "./ui";
import { isReachable, lansOf, linkDirection, siteIssues, spokesOf } from "../lib/site";
import { ROLE_LABEL, ROLE_SERVER, connectionRole } from "../lib/tunnel";

const HUB_Y = 72; // px
const ROW = 132; // px entre filas de clientes

// Posiciones (en %) y alto del lienzo (px).
function layout(sites) {
  const [hub, ...spokes] = sites;
  const pos = {};
  const first = HUB_Y + 172;
  const rows = Math.ceil(spokes.length / 2);
  const height = spokes.length === 1 ? first + 70 : first + (rows - 1) * ROW + 70;
  const y = (px) => (px / height) * 100;
  pos[hub.id] = { x: 50, y: y(HUB_Y) };
  spokes.forEach((s, i) => {
    pos[s.id] =
      spokes.length === 1
        ? { x: 50, y: y(first) }
        : { x: i % 2 === 0 ? 26 : 74, y: y(first + Math.floor(i / 2) * ROW) };
  });
  return { pos, height };
}

const Stage = ({ link, selectedId, onSelect, onRemove }) => {
  const [hub] = link.sites;
  const { pos, height } = layout(link.sites);
  const edges = spokesOf(link).map((s) => ({ a: hub, b: s, dir: linkDirection(hub, s) }));
  const canRemove = link.sites.length > 2;

  return (
    <div>
      <div className="relative overflow-hidden rounded-2xl bg-raised/40 ring-1 ring-line" style={{ height }}>
        <div
          aria-hidden
          className="absolute inset-0 text-ink/10"
          style={{
            backgroundImage: "radial-gradient(currentColor 1px, transparent 1px)",
            backgroundSize: "20px 20px",
          }}
        />

        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden
        >
          {edges.map(({ a, b, dir }) => (
            <line
              key={b.id}
              x1={pos[a.id].x}
              y1={pos[a.id].y}
              x2={pos[b.id].x}
              y2={pos[b.id].y}
              vectorEffect="non-scaling-stroke"
              strokeWidth="2"
              strokeLinecap="round"
              className={`beam-line ${dir.kind === "none" ? "is-idle" : ""}`}
              style={{ stroke: dir.kind === "none" ? "var(--bad)" : "var(--accent)", opacity: 0.7 }}
            />
          ))}
        </svg>

        {edges.map(({ a, b, dir }) => (
          <Edge key={b.id} a={a} b={b} dir={dir} pos={pos} />
        ))}

        {link.sites.map((site) => (
          <Node
            key={site.id}
            link={link}
            site={site}
            at={pos[site.id]}
            selected={site.id === selectedId}
            onSelect={() => onSelect(site.id)}
            onRemove={canRemove ? () => onRemove(site.id) : null}
          />
        ))}
      </div>

      <p className="mt-2.5 flex items-center justify-center gap-4 text-[11px] text-mute">
        <span className="flex items-center gap-1.5">
          <i className="h-2 w-2 rounded-full bg-accent" /> inicia la conexión
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-2 w-2 rounded-full bg-accent2" /> responde
        </span>
      </p>
    </div>
  );
};

// Paquetes de ida (iniciador -> receptor) y de vuelta, más la etiqueta con el
// puerto UDP.
function Edge({ a, b, dir, pos }) {
  const pct = (p) => ({ x: `${p.x}%`, y: `${p.y}%` });
  const A = pct(pos[a.id]);
  const B = pct(pos[b.id]);
  const mid = { x: (pos[a.id].x + pos[b.id].x) / 2, y: (pos[a.id].y + pos[b.id].y) / 2 };

  // La petición viaja de quien inicia a quien escucha.
  const [from, to] = dir.kind === "to-a" ? [B, A] : [A, B];
  const flows =
    dir.kind === "none"
      ? []
      : [
          { from, to, c: "var(--accent)", delay: 0 },
          { from: to, to: from, c: "var(--accent2)", delay: 1.3 },
        ];

  const label =
    dir.kind === "none"
      ? "sin IP pública"
      : dir.kind === "to-a"
        ? `UDP ${a.port}`
        : dir.kind === "to-b"
          ? `UDP ${b.port}`
          : `UDP ${a.port} · ${b.port}`;

  return (
    <>
      {flows.map((f, i) => (
        <span
          key={i}
          aria-hidden
          className="packet"
          style={{
            "--x1": f.from.x,
            "--y1": f.from.y,
            "--x2": f.to.x,
            "--y2": f.to.y,
            "--c": f.c,
            "--delay": `${f.delay}s`,
          }}
        />
      ))}
      <span
        className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border bg-bg/90 px-2 py-0.5 font-mono text-[10px] font-bold backdrop-blur ${
          dir.kind === "none" ? "border-bad/50 text-bad" : "border-line text-mute"
        }`}
        style={{ left: `${mid.x}%`, top: `${mid.y}%` }}
      >
        {label}
      </span>
    </>
  );
}

function Node({ link, site, at, selected, onSelect, onRemove }) {
  const [armed, setArmed] = useState(false);
  const role = connectionRole(link, site);
  const reachable = isReachable(site);
  const problems = siteIssues(link, site).length;
  const lans = lansOf(site);

  return (
    <div
      className="absolute w-32 -translate-x-1/2 -translate-y-1/2"
      style={{ left: `${at.x}%`, top: `${at.y}%` }}
      onMouseLeave={() => setArmed(false)}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className={`panel panel-solid relative w-full p-3 text-left transition hover:border-accent/60 ${
          selected ? "ring-accent" : ""
        }`}
      >
        <span className="mb-2 flex items-center gap-2">
          <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#090c16] text-[#8ab4ff]">
            <Router size={16} />
            <span
              className={`absolute -bottom-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full text-white ring-2 ring-bg ${
                reachable ? "bg-accent" : "bg-mute"
              }`}
            >
              {reachable ? <Globe size={8} /> : <ShieldOff size={8} />}
            </span>
          </span>
          <Pill tone={role === ROLE_SERVER ? "accent" : "accent2"}>{ROLE_LABEL[role]}</Pill>
        </span>
        <span className="block truncate text-sm font-bold text-ink">{site.name || "Sin nombre"}</span>
        <span className="block truncate font-mono text-[11px] text-mute">{site.tunnelIp || "—"}</span>
        <span className="block truncate font-mono text-[11px] text-mute/80">
          {lans.length ? lans.join(" ") : "sin LAN"}
        </span>
        {problems > 0 && (
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-bad" title="Hay datos por revisar" />
        )}
      </button>

      {onRemove && (
        <button
          type="button"
          onClick={() => (armed ? onRemove() : setArmed(true))}
          title={armed ? "Pulsa otra vez para eliminar" : "Eliminar router"}
          aria-label={armed ? `Confirmar: eliminar ${site.name}` : `Eliminar ${site.name}`}
          className={`absolute -right-2 -top-2 flex h-6 items-center justify-center rounded-full border text-[10px] font-bold shadow transition ${
            armed
              ? "border-bad bg-bad px-2 text-white"
              : "w-6 border-line bg-bg text-mute hover:border-bad hover:text-bad"
          }`}
        >
          {armed ? "¿Eliminar?" : <X size={12} />}
        </button>
      )}
    </div>
  );
}

export default Stage;
