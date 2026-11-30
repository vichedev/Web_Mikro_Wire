// Diagrama de la topología del enlace como SVG, para descargarlo como imagen
// (PNG o SVG) y documentar cómo quedó. Lógica pura, sin React ni DOM.
//
// Dibuja cada router como una tarjeta (nombre, rol, IP pública, IP del túnel y
// llave pública abreviada), sus LAN como bloques conectados, y los túneles
// entre ellos con una flecha desde quien INICIA la conexión hacia quien la
// recibe. Nunca incluye llaves privadas ni Preshared Keys.
import {
  ifaceOf,
  isReachable,
  lansOf,
  linkDirection,
  spokesOf,
  transitNetOf,
  tunnelCidrOf,
} from "./site";
import { ROLE_LABEL, ROLE_SERVER, connectionRole } from "./tunnel";

const THEMES = {
  dark: {
    bg1: "#080a12",
    bg2: "#10162b",
    grid: "rgba(255,255,255,0.05)",
    card: "#11141f",
    cardStroke: "rgba(255,255,255,0.16)",
    ink: "#eef1f8",
    mute: "#8b93a7",
    accent: "#6b9bff",
    accentInk: "#07112a",
    accent2: "#ff9a6c",
    bad: "#fb7185",
    lan: "rgba(255,255,255,0.045)",
    lanStroke: "rgba(255,255,255,0.22)",
    glowA: "#4a6bff",
    glowB: "#ff7a4d",
    glowOpacity: 0.34,
  },
  light: {
    bg1: "#f7f9fd",
    bg2: "#e3eaf7",
    grid: "rgba(14,22,48,0.06)",
    card: "#ffffff",
    cardStroke: "rgba(14,22,48,0.18)",
    ink: "#0d1424",
    mute: "#5a647a",
    accent: "#3b6cf5",
    accentInk: "#ffffff",
    accent2: "#e2552a",
    bad: "#be123c",
    lan: "rgba(14,22,48,0.035)",
    lanStroke: "rgba(14,22,48,0.26)",
    glowA: "#7da0ff",
    glowB: "#ffa07a",
    glowOpacity: 0.3,
  },
};

const SANS = "'Segoe UI Variable Text','Segoe UI',system-ui,-apple-system,Roboto,Helvetica,Arial,sans-serif";
const MONO = "'Cascadia Code',Consolas,'SF Mono',Menlo,'DejaVu Sans Mono',monospace";

const NODE = { w: 244, h: 134 };
const LAN_W = 208;
const GAP = 38; // hueco entre una tarjeta y su bloque de LAN
const lanHeight = (n) => 36 + n * 22;

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const clip = (s, n) => (String(s).length > n ? `${String(s).slice(0, n - 1)}…` : String(s));
// "1ab+8WilcYgY…x9Eg=" para identificar una llave sin ocupar media pantalla.
const shortKey = (k) => (k && k.length > 20 ? `${k.slice(0, 8)}…${k.slice(-6)}` : k || "");

// --- Geometría ---

const rectOf = (c, w, h) => ({ x: c.x - w / 2, y: c.y - h / 2, w, h });
const overlaps = (a, b, pad = 10) =>
  a.x < b.x + b.w + pad && a.x + a.w + pad > b.x && a.y < b.y + b.h + pad && a.y + a.h + pad > b.y;

// ¿El segmento p-q atraviesa el rectángulo? (muestreo: de sobra para esto)
function segmentHitsRect(p, q, r, pad = 6) {
  for (let t = 0; t <= 1; t += 0.02) {
    const x = p.x + (q.x - p.x) * t;
    const y = p.y + (q.y - p.y) * t;
    if (x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad) return true;
  }
  return false;
}

// Punto donde la línea que sale del centro de una tarjeta hacia `toward` corta
// su borde (más `gap` para que la flecha no toque la tarjeta).
function edgePoint(center, toward, gap = 8) {
  const dx = toward.x - center.x;
  const dy = toward.y - center.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const t = Math.min(
    ux ? NODE.w / 2 / Math.abs(ux) : Infinity,
    uy ? NODE.h / 2 / Math.abs(uy) : Infinity
  );
  return { x: center.x + ux * (t + gap), y: center.y + uy * (t + gap) };
}

// Dos routers: enfrentados. Más: el servidor al centro y los demás en elipse.
function placeNodes(sites) {
  const [hub, ...spokes] = sites;
  const pos = {};
  if (spokes.length === 1) {
    pos[hub.id] = { x: -350, y: 0 };
    pos[spokes[0].id] = { x: 350, y: 0 };
    return pos;
  }
  pos[hub.id] = { x: 0, y: 0 };
  const n = spokes.length;
  const extra = Math.max(0, n - 6);
  const rx = 500 + extra * 55;
  const ry = 320 + extra * 40;
  const start = n % 2 === 0 ? Math.PI : -Math.PI / 2;
  spokes.forEach((s, i) => {
    const a = start + (2 * Math.PI * i) / n;
    pos[s.id] = { x: rx * Math.cos(a), y: ry * Math.sin(a) };
  });
  return pos;
}

// Dirección preferida para el bloque de LAN de cada router: hacia fuera del
// centro; para el servidor, hacia abajo. Se prueban las 8 direcciones y se
// elige la primera que no choque con tarjetas, otros bloques ni líneas.
const DIRS = [
  [0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1],
];

function placeLans(sites, pos, edges) {
  const nodeRects = sites.map((s) => rectOf(pos[s.id], NODE.w, NODE.h));
  const placed = [];
  const out = {};

  sites.forEach((site, idx) => {
    const lans = lansOf(site);
    if (!lans.length) return;
    const c = pos[site.id];
    const h = lanHeight(lans.length);
    // En punto a punto las dos LAN van debajo; en estrella, hacia fuera del centro.
    const outward = idx === 0 || sites.length === 2 ? [0, 1] : [Math.sign(c.x) || 0, Math.sign(c.y) || 0];
    const order = [outward, ...DIRS.filter((d) => d[0] !== outward[0] || d[1] !== outward[1])];

    // Bloque pegado a la tarjeta en la dirección (dx, dy); en diagonal, en la esquina.
    const candidate = ([dx, dy]) => {
      const cx = dx ? c.x + dx * (NODE.w / 2 + GAP + LAN_W / 2) : c.x;
      const cy = dy ? c.y + dy * (NODE.h / 2 + GAP + h / 2) : c.y;
      return { rect: rectOf({ x: cx, y: cy }, LAN_W, h), dir: [dx, dy] };
    };

    const isFree = ({ rect }) =>
      !nodeRects.some((r, i) => i !== idx && overlaps(rect, r, 14)) &&
      !placed.some((p) => overlaps(rect, p, 14)) &&
      !edges.some(([p, q]) => segmentHitsRect(p, q, rect, 8));

    // Primero la dirección preferida y luego las demás; si ninguna queda libre
    // se usa la preferida igualmente.
    const chosen = order.map(candidate).find(isFree) ?? candidate(order[0]);
    placed.push(chosen.rect);
    out[site.id] = { ...chosen, lans };
  });
  return out;
}

// --- Dibujo ---

function routerIcon(x, y, t) {
  // Caja de router con dos antenas y tres luces.
  return `
    <rect x="${x}" y="${y}" width="36" height="36" rx="11" fill="${t.accent}" fill-opacity="0.16" stroke="${t.accent}" stroke-opacity="0.55"/>
    <rect x="${x + 7}" y="${y + 17}" width="22" height="9" rx="3" fill="none" stroke="${t.accent}" stroke-width="1.8"/>
    <circle cx="${x + 12}" cy="${y + 21.5}" r="1.2" fill="${t.accent}"/><circle cx="${x + 17}" cy="${y + 21.5}" r="1.2" fill="${t.accent}"/><circle cx="${x + 22}" cy="${y + 21.5}" r="1.2" fill="${t.accent}"/>
    <path d="M${x + 11} ${y + 17} L${x + 9} ${y + 9} M${x + 25} ${y + 17} L${x + 27} ${y + 9}" stroke="${t.accent}" stroke-width="1.8" stroke-linecap="round"/>`;
}

function nodeSvg(link, site, c, t) {
  const x = c.x - NODE.w / 2;
  const y = c.y - NODE.h / 2;
  const role = connectionRole(link, site);
  const server = role === ROLE_SERVER;
  const roleFill = server ? t.accent : t.accent2;
  const reachable = isReachable(site);
  const host = reachable ? `${site.publicHost}:${site.port}` : "detrás de NAT";
  const label = (txt, ly) =>
    `<text x="${x + 18}" y="${y + ly}" font-family="${SANS}" font-size="9.5" font-weight="700" letter-spacing="1.4" fill="${t.mute}">${txt}</text>`;
  const value = (txt, ly, color = t.ink) =>
    `<text x="${x + 78}" y="${y + ly}" font-family="${MONO}" font-size="12.5" fill="${color}">${esc(txt)}</text>`;

  return `
  <g>
    <rect x="${x}" y="${y}" width="${NODE.w}" height="${NODE.h}" rx="20" fill="${server ? t.glowA : t.glowB}" opacity="${t.glowOpacity}" filter="url(#blur)"/>
    <rect x="${x}" y="${y}" width="${NODE.w}" height="${NODE.h}" rx="20" fill="${t.card}" stroke="${server ? t.accent : t.cardStroke}" stroke-width="${server ? 2 : 1.4}"/>
    ${routerIcon(x + 16, y + 14, t)}
    <circle cx="${x + 49}" cy="${y + 17}" r="5" fill="${reachable ? t.accent : t.card}" stroke="${reachable ? t.card : t.mute}" stroke-width="2"/>
    <text x="${x + 62}" y="${y + 38}" font-family="${SANS}" font-size="17" font-weight="800" fill="${t.ink}">${esc(clip(site.name || "Sin nombre", 14))}</text>
    <rect x="${x + NODE.w - 86}" y="${y + 16}" width="70" height="20" rx="10" fill="${roleFill}"/>
    <text x="${x + NODE.w - 51}" y="${y + 30}" text-anchor="middle" font-family="${SANS}" font-size="10" font-weight="800" letter-spacing="1.1" fill="${server ? t.accentInk : "#1a0b04"}">${ROLE_LABEL[role].toUpperCase()}</text>
    <line x1="${x + 16}" y1="${y + 58}" x2="${x + NODE.w - 16}" y2="${y + 58}" stroke="${t.cardStroke}" stroke-width="1"/>
    ${label("PÚBLICA", 78)}${value(clip(host, 22), 79, reachable ? t.ink : t.mute)}
    ${label("TÚNEL", 99)}${value(site.tunnelIp ? tunnelCidrOf(link, site) : "—", 100)}
    ${label("CLAVE", 120)}${value(shortKey(site.publicKey), 121, t.mute)}
  </g>`;
}

function lanSvg(site, node, lanBox, t) {
  const { rect, lans } = lanBox;
  const c = { x: node.x, y: node.y };
  const lc = { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
  const rows = lans
    .map(
      (n, i) =>
        `<text x="${rect.x + 40}" y="${rect.y + 52 + i * 22}" font-family="${MONO}" font-size="12.5" fill="${t.ink}">${esc(n)}</text>
         <circle cx="${rect.x + 26}" cy="${rect.y + 48 + i * 22}" r="3" fill="${t.accent}" fill-opacity="0.8"/>`
    )
    .join("");
  return `
  <g>
    <line x1="${c.x}" y1="${c.y}" x2="${lc.x}" y2="${lc.y}" stroke="${t.lanStroke}" stroke-width="2" stroke-dasharray="2 6" stroke-linecap="round"/>
  </g>
  <g data-lan-of="${esc(site.id)}">
    <rect x="${rect.x}" y="${rect.y}" width="${rect.w}" height="${rect.h}" rx="16" fill="${t.card}"/>
    <rect x="${rect.x}" y="${rect.y}" width="${rect.w}" height="${rect.h}" rx="16" fill="${t.lan}" stroke="${t.lanStroke}" stroke-width="1.4" stroke-dasharray="6 5"/>
    <text x="${rect.x + 18}" y="${rect.y + 24}" font-family="${SANS}" font-size="10" font-weight="800" letter-spacing="1.6" fill="${t.mute}">LAN · ${esc(clip(site.name, 12).toUpperCase())}</text>
    ${rows}
  </g>`;
}

function edgeSvg(a, b, dir, pa, pb, t) {
  const bad = dir.kind === "none";
  const color = bad ? t.bad : t.accent;
  const p1 = edgePoint(pa, pb);
  const p2 = edgePoint(pb, pa);
  // from -> to: sentido de la petición (quien inicia hacia quien escucha).
  const toward =
    dir.kind === "to-a" ? "start" : dir.kind === "to-b" ? "end" : dir.kind === "both" ? "both" : "none";
  const markers = `${toward === "end" || toward === "both" ? ' marker-end="url(#arrow)"' : ""}${
    toward === "start" || toward === "both" ? ' marker-start="url(#arrow)"' : ""
  }`;
  const text = bad
    ? "sin IP pública"
    : dir.kind === "to-a"
      ? `UDP ${a.port}`
      : dir.kind === "to-b"
        ? `UDP ${b.port}`
        : `UDP ${a.port} ⇄ ${b.port}`;
  const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
  const w = text.length * 7.6 + 28;
  return `
  <g>
    <line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="${color}" stroke-opacity="0.28" stroke-width="9" stroke-linecap="round" filter="url(#blur)"/>
    <line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-dasharray="${bad ? "10 8" : "1 9"}"${markers}/>
    <rect x="${mid.x - w / 2}" y="${mid.y - 14}" width="${w}" height="28" rx="14" fill="${t.card}" stroke="${color}" stroke-opacity="0.6" stroke-width="1.4"/>
    <text x="${mid.x}" y="${mid.y + 4.5}" text-anchor="middle" font-family="${MONO}" font-size="12.5" font-weight="700" fill="${bad ? t.bad : t.ink}">${esc(text)}</text>
  </g>`;
}

const MARK = (x, y, t) => `
  <g transform="translate(${x} ${y})">
    <rect width="34" height="34" rx="10" fill="${t.ink}"/>
    <path d="M9 17h16" stroke="${t.accent}" stroke-width="2" stroke-dasharray="2.5 3" stroke-linecap="round"/>
    <circle cx="9" cy="17" r="3.6" fill="${t.accent}"/><circle cx="25" cy="17" r="3.6" fill="${t.accent2}"/>
  </g>`;

/**
 * Devuelve { svg, width, height } con la topología del enlace.
 * `theme`: "dark" | "light". `now`: fecha que se imprime (para pruebas).
 */
export function buildTopologySvg(link, { theme = "dark", now = new Date() } = {}) {
  const t = THEMES[theme] ?? THEMES.dark;
  const sites = link.sites;
  const [hub] = sites;
  const pos = placeNodes(sites);
  const edges = spokesOf(link).map((s) => ({ a: hub, b: s, dir: linkDirection(hub, s) }));
  const lines = edges.map(({ a, b }) => [pos[a.id], pos[b.id]]);
  const lans = placeLans(sites, pos, lines);

  // Límites de todo lo dibujado
  const rects = [
    ...sites.map((s) => rectOf(pos[s.id], NODE.w, NODE.h)),
    ...Object.values(lans).map((l) => l.rect),
  ];
  const minX = Math.min(...rects.map((r) => r.x));
  const maxX = Math.max(...rects.map((r) => r.x + r.w));
  const minY = Math.min(...rects.map((r) => r.y));
  const maxY = Math.max(...rects.map((r) => r.y + r.h));
  const PAD = 80;
  const HEAD = 150;
  const FOOT = 84;
  const width = Math.max(1100, Math.round(maxX - minX + PAD * 2));
  const height = Math.round(maxY - minY + HEAD + FOOT + PAD);
  const ox = (width - (maxX - minX)) / 2 - minX;
  const oy = HEAD + PAD / 2 - minY;

  const date = now.toLocaleString("es", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const net = transitNetOf(link) || "—";

  const body = `
    ${edges.map(({ a, b, dir }) => edgeSvg(a, b, dir, pos[a.id], pos[b.id], t)).join("")}
    ${sites.filter((s) => lans[s.id]).map((s) => lanSvg(s, pos[s.id], lans[s.id], t)).join("")}
    ${sites.map((s) => nodeSvg(link, s, pos[s.id], t)).join("")}`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${t.bg1}"/><stop offset="1" stop-color="${t.bg2}"/></linearGradient>
    <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse"><path d="M48 0H0V48" fill="none" stroke="${t.grid}" stroke-width="1"/></pattern>
    <radialGradient id="fade" cx="0.5" cy="0.35" r="0.75"><stop offset="0.25" stop-color="#fff"/><stop offset="1" stop-color="#000"/></radialGradient>
    <mask id="gridMask"><rect width="${width}" height="${height}" fill="url(#fade)"/></mask>
    <filter id="blur" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="16"/></filter>
    <radialGradient id="glowA"><stop offset="0" stop-color="${t.glowA}" stop-opacity="${t.glowOpacity}"/><stop offset="1" stop-color="${t.glowA}" stop-opacity="0"/></radialGradient>
    <radialGradient id="glowB"><stop offset="0" stop-color="${t.glowB}" stop-opacity="${t.glowOpacity * 0.5}"/><stop offset="1" stop-color="${t.glowB}" stop-opacity="0"/></radialGradient>
    <marker id="arrow" viewBox="0 0 12 12" refX="10" refY="6" markerUnits="userSpaceOnUse" markerWidth="15" markerHeight="15" orient="auto-start-reverse"><path d="M1 1 L11 6 L1 11 L3.5 6 z" fill="${t.accent}"/></marker>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#bg)"/>
  <circle cx="${width * 0.12}" cy="-20" r="420" fill="url(#glowA)"/>
  <circle cx="${width * 0.9}" cy="${height * 0.05}" r="380" fill="url(#glowB)"/>
  <rect width="${width}" height="${height}" fill="url(#grid)" mask="url(#gridMask)"/>

  <!-- Encabezado -->
  <text x="64" y="70" font-family="${SANS}" font-size="12" font-weight="800" letter-spacing="3.2" fill="${t.accent}">TOPOLOGÍA DEL ENLACE</text>
  <text x="64" y="112" font-family="${SANS}" font-size="38" font-weight="900" fill="${t.ink}">${esc(ifaceOf(link))}</text>
  <text x="64" y="138" font-family="${MONO}" font-size="14" fill="${t.mute}">${esc(net)}  ·  ${sites.length} routers  ·  MTU ${esc(link.mtu)}  ·  ${link.usePsk ? "con" : "sin"} Preshared Key</text>
  ${MARK(width - 64 - 34 - 110, 54, t)}
  <text x="${width - 64}" y="77" text-anchor="end" font-family="${SANS}" font-size="20" font-weight="800" fill="${t.ink}">Mikro<tspan fill="${t.accent}">Wire</tspan></text>
  <text x="${width - 64}" y="96" text-anchor="end" font-family="${SANS}" font-size="11" fill="${t.mute}">VPN WireGuard · RouterOS 7</text>

  <g transform="translate(${ox} ${oy})">${body}</g>

  <!-- Pie y leyenda -->
  <line x1="64" y1="${height - FOOT + 14}" x2="${width - 64}" y2="${height - FOOT + 14}" stroke="${t.cardStroke}" stroke-width="1"/>
  <text x="64" y="${height - 36}" font-family="${SANS}" font-size="12" fill="${t.mute}">Generado el ${esc(date)}</text>
  <g transform="translate(${width - 64 - 470} ${height - 40})" font-family="${SANS}" font-size="12" fill="${t.mute}">
    <line x1="0" y1="0" x2="34" y2="0" stroke="${t.accent}" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 8" marker-end="url(#arrow)"/>
    <text x="48" y="4">Quien inicia la conexión</text>
    <rect x="212" y="-9" width="26" height="18" rx="5" fill="none" stroke="${t.lanStroke}" stroke-width="1.4" stroke-dasharray="4 3"/>
    <text x="246" y="4">Red local (LAN)</text>
    <rect x="352" y="-8" width="14" height="16" rx="8" fill="${t.accent}"/><text x="372" y="4">Servidor</text>
    <rect x="428" y="-8" width="14" height="16" rx="8" fill="${t.accent2}"/><text x="448" y="4">Cliente</text>
  </g>
</svg>`;

  return { svg, width, height };
}

// data: URL del SVG, para mostrarlo en un <img> o rasterizarlo.
export const svgDataUrl = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
