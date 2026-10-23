// Lectura de la configuración actual de un router, para no chocar con lo que
// ya está en producción.
//
// El usuario ejecuta SCAN_COMMAND en el MikroTik (solo lee, no cambia nada) y
// pega la salida aquí. Cada línea es "tipo valor...":
//   ident Oficina-Quito
//   if bridge
//   addr 192.168.88.1/24 bridge
//   route 10.8.0.0/24 wg-otra
//   wg wg-otra 13231
import { cidrsOverlap, extractIps, isValidCidr, networkOf, parseCidr } from "./network";

export const SCAN_COMMAND = [
  `:put ("ident " . [/system/identity/get name])`,
  `:foreach i in=[/interface/find] do={:put ("if " . [/interface/get $i name])}`,
  `:foreach i in=[/ip/address/find] do={:put ("addr " . [/ip/address/get $i address] . " " . [/ip/address/get $i interface])}`,
  `:foreach i in=[/ip/route/find where dst-address!=0.0.0.0/0] do={:put ("route " . [/ip/route/get $i dst-address] . " " . [:tostr [/ip/route/get $i gateway]])}`,
  `:foreach i in=[/interface/wireguard/find] do={:put ("wg " . [/interface/wireguard/get $i name] . " " . [/interface/wireguard/get $i listen-port])}`,
].join("; ");

const EMPTY = {
  identity: "",
  interfaces: [],
  addresses: [],
  routes: [],
  wireguard: [],
};

export function parseScan(text) {
  const scan = { ...EMPTY, interfaces: [], addresses: [], routes: [], wireguard: [] };
  let structured = false;
  for (const raw of (text || "").split(/\r?\n/)) {
    const m = raw.trim().match(/^(ident|if|addr|route|wg)\s+(.+)$/);
    if (!m) continue;
    structured = true;
    const [, kind, rest] = m;
    const parts = rest.trim().split(/\s+/);
    if (kind === "ident") scan.identity = rest.trim();
    else if (kind === "if") scan.interfaces.push(rest.trim());
    else if (kind === "addr" && isValidCidr(parts[0]))
      scan.addresses.push({
        address: parts[0],
        network: networkOf(parts[0]),
        iface: parts.slice(1).join(" "),
      });
    else if (kind === "route" && isValidCidr(parts[0]))
      scan.routes.push({ network: networkOf(parts[0]), gateway: parts.slice(1).join(" ") });
    else if (kind === "wg") {
      const port = parts.pop();
      scan.wireguard.push({ name: parts.join(" "), port });
    }
  }
  // Si pegaron otra cosa (p. ej. /ip/route/print), al menos se toman las redes.
  if (!structured) {
    extractIps(text)
      .filter((x) => x.includes("/") && isValidCidr(x))
      .forEach((c) => scan.routes.push({ network: networkOf(c), gateway: "" }));
  }
  return scan;
}

export const hasScan = (site) => !!(site.scan || "").trim();

// Redes que ya usa el router, ignorando lo que pertenece a este mismo enlace
// (si se vuelve a leer después de instalar).
export function usedNetworks(scan, iface) {
  const nets = new Map();
  scan.addresses
    .filter((a) => a.iface !== iface)
    .forEach((a) => nets.set(a.network, `${a.address} en ${a.iface}`));
  scan.routes
    .filter((r) => !r.gateway.split(/[\s,;]+/).includes(iface))
    .forEach((r) => {
      if (!nets.has(r.network))
        nets.set(r.network, r.gateway ? `ruta vía ${r.gateway}` : "ruta");
    });
  return [...nets].map(([network, where]) => ({ network, where }));
}

const CGNAT = "100.64.0.0/10";
const PRIVATE = ["10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"];

export const isVpnIface = (scan, name) => scan.wireguard.some((w) => w.name === name);

// Redes del router que pueden ser la LAN: privadas, no del ISP ni demasiado
// grandes, y que no sean de este enlace ni de otra WireGuard.
export function lanCandidates(scan, iface) {
  const seen = new Set();
  return scan.addresses
    .filter((a) => a.iface !== iface && !isVpnIface(scan, a.iface))
    .filter((a) => PRIVATE.some((p) => cidrsOverlap(a.network, p)))
    .filter((a) => !cidrsOverlap(a.network, CGNAT))
    .filter((a) => parseCidr(a.network).prefix >= 16 && parseCidr(a.network).prefix <= 30)
    .filter((a) => !seen.has(a.network) && seen.add(a.network));
}
