// Modelo del enlace sitio a sitio: N routers MikroTik unidos por WireGuard.
//
// sites[0] es la sede "central" (en punto a punto, el Sitio A). Las demás se
// conectan a ella. Con 2 sedes es un enlace punto a punto; con más, una
// estrella (hub-and-spoke) donde la central puede reenviar el tráfico entre
// sucursales. Todo es lógica pura, sin React.
import {
  generateKeyPair,
  generatePresharedKey,
  isValidWgKey,
  randomPort,
} from "./wireguard";
import { deriveIfaceName, safeRouterName } from "./names";
import {
  cidrsOverlap,
  hostOf,
  isPrivateIp,
  isUsableHost,
  isValidCidr,
  networkOf,
  nextFreeIp,
  parseCidr,
  splitList,
} from "./network";
import { hasScan, parseScan, usedNetworks } from "./scan";

export const TOPO_PTP = "ptp";
export const TOPO_HUB = "hub";

export const DEFAULT_MTU = "1420";

// Red de tránsito aleatoria en 10.200.0.0 - 10.249.255.0: lejos de los
// rangos típicos de LAN (192.168.x, 10.0.x, 10.10.x). `avoid` son redes que
// ya existen (LAN de las sedes y lo leído de los routers).
export function randomTransit(avoid = []) {
  const b = new Uint8Array(2);
  for (let tries = 0; tries < 500; tries++) {
    crypto.getRandomValues(b);
    const candidate = `10.${200 + (b[0] % 50)}.${b[1]}.1/24`;
    if (!avoid.some((net) => cidrsOverlap(networkOf(candidate), net))) return candidate;
  }
  return `10.${200 + (b[0] % 50)}.${b[1]}.1/24`;
}

const DEFAULT_NAME = /^(Sitio-[A-Z]|Central|Sucursal-\d+)$/;

export const defaultSiteName = (topology, index) =>
  topology === TOPO_PTP
    ? `Sitio-${String.fromCharCode(65 + index)}`
    : index === 0
      ? "Central"
      : `Sucursal-${index}`;

export function createSite(seq, name, avoidPorts = []) {
  const keys = generateKeyPair();
  return {
    id: `s${seq}`,
    seq,
    name,
    privateKey: keys.privateKey,
    publicKey: keys.publicKey,
    // PSK del par (central <-> esta sede). En la central no se usa.
    psk: generatePresharedKey(),
    port: randomPort(avoidPorts),
    // IP pública o dominio (DDNS / mynetname). Vacío = detrás de NAT/CGNAT:
    // esta sede no recibe conexiones, solo las inicia.
    publicHost: "",
    lans: "",
    wanType: "list",
    wan: "WAN",
    allowMgmt: false,
    tunnelIp: "",
    // Salida pegada del comando de lectura del router (ver scan.js).
    scan: "",
  };
}

export function createLink() {
  const a = createSite(1, defaultSiteName(TOPO_PTP, 0));
  const b = createSite(2, defaultSiteName(TOPO_PTP, 1), [a.port]);
  return reconcileTunnelIps({
    name: "",
    iface: "",
    topology: TOPO_PTP,
    transit: randomTransit(),
    mtu: DEFAULT_MTU,
    keepalive: true,
    usePsk: true,
    spokeToSpoke: true,
    nextSeq: 3,
    sites: [a, b],
  });
}

// Al cambiar de topología se renombran solo las sedes con nombre por defecto.
export function renameDefaults(link, topology) {
  return {
    ...link,
    sites: link.sites.map((s, i) =>
      DEFAULT_NAME.test(s.name) ? { ...s, name: defaultSiteName(topology, i) } : s
    ),
  };
}

// --- Valores derivados ---

export const ifaceOf = (link) => link.iface || deriveIfaceName(link.name);
export const hubOf = (link) => link.sites[0];
export const spokesOf = (link) => link.sites.slice(1);
export const isHubSite = (link, site) => link.sites[0]?.id === site.id;
export const isReachable = (site) => !!(site.publicHost || "").trim();
export const transitNetOf = (link) => networkOf(link.transit);
export const tunnelCidrOf = (link, site) =>
  `${site.tunnelIp}/${parseCidr(link.transit)?.prefix ?? 32}`;

export const roleOf = (link, site) =>
  link.topology === TOPO_PTP
    ? `Sitio ${String.fromCharCode(65 + link.sites.indexOf(site))}`
    : isHubSite(link, site)
      ? "Central"
      : "Sucursal";

// "192.168.10.1/24, 10.5.0.0/16" -> redes normalizadas y tokens inválidos.
export function parseLans(text) {
  const valid = [];
  const invalid = [];
  for (const token of splitList(text)) {
    if (isValidCidr(token)) {
      const net = networkOf(token);
      if (!valid.includes(net)) valid.push(net);
    } else invalid.push(token);
  }
  return { valid, invalid };
}

export const lansOf = (site) => parseLans(site.lans).valid;

// ¿La central reenvía tráfico entre sucursales?
export const relaysSpokes = (link) =>
  link.topology === TOPO_HUB && link.spokeToSpoke && link.sites.length > 2;

const peerTo = (link, remote, allowed, routes, psk) => ({
  remote,
  allowed,
  routes,
  psk: link.usePsk ? psk : "",
  // Solo se apunta a quien puede recibir conexiones; el otro lado responde.
  endpoint: isReachable(remote)
    ? { host: remote.publicHost.trim(), port: remote.port }
    : null,
  keepalive: link.keepalive && isReachable(remote),
});

// Peers que lleva el router de `site`, con su allowed-address y las LAN
// remotas que hay que enrutar por el túnel.
export function peersOf(link, site) {
  const hub = hubOf(link);
  const spokes = spokesOf(link);

  if (site.id === hub.id) {
    return spokes.map((s) =>
      peerTo(link, s, [`${s.tunnelIp}/32`, ...lansOf(s)], lansOf(s), s.psk)
    );
  }

  const relay = relaysSpokes(link);
  const others = relay
    ? spokes.filter((s) => s.id !== site.id).flatMap(lansOf)
    : [];
  const routes = [...lansOf(hub), ...others];
  // Con reenvío entre sucursales, toda la red de tránsito va por la central
  // (para alcanzar también las IPs de túnel de las otras sucursales).
  const tunnel = relay ? transitNetOf(link) : `${hub.tunnelIp}/32`;
  return [peerTo(link, hub, [tunnel, ...routes], routes, site.psk)];
}

export const remoteLansOf = (link, site) => [
  ...new Set(peersOf(link, site).flatMap((p) => p.routes)),
];

// Quién inicia la conexión entre dos sedes, para el mapa.
export function linkDirection(a, b) {
  const ra = isReachable(a);
  const rb = isReachable(b);
  if (ra && rb) return { kind: "both" };
  if (ra) return { kind: "to-a", from: b, to: a };
  if (rb) return { kind: "to-b", from: a, to: b };
  return { kind: "none" };
}

// --- Altas, bajas y cambios ---

// La central toma la primera IP de la red de tránsito. Las demás sedes
// conservan su IP si sigue siendo válida (no romper lo ya desplegado) y solo
// se reasignan las que quedaron fuera o repetidas.
export function reconcileTunnelIps(link) {
  const c = parseCidr(link.transit);
  if (!c) return link;
  const [hub, ...spokes] = link.sites;
  const taken = [c.ip];
  const fixed = spokes.map((s) => {
    const ok = isUsableHost(s.tunnelIp, link.transit) && !taken.includes(s.tunnelIp);
    if (ok) taken.push(s.tunnelIp);
    return { ...s, tunnelIp: ok ? s.tunnelIp : "" };
  });
  for (const s of fixed) {
    if (!s.tunnelIp) {
      s.tunnelIp = hostOf(nextFreeIp(link.transit, taken));
      if (s.tunnelIp) taken.push(s.tunnelIp);
    }
  }
  return { ...link, sites: [{ ...hub, tunnelIp: c.ip }, ...fixed] };
}

export function addSite(link) {
  const seq = Math.max(link.nextSeq || 1, ...link.sites.map((s) => s.seq + 1));
  const site = createSite(
    seq,
    defaultSiteName(link.topology, link.sites.length),
    link.sites.map((s) => s.port)
  );
  return reconcileTunnelIps({ ...link, nextSeq: seq + 1, sites: [...link.sites, site] });
}

export const removeSite = (link, id) =>
  reconcileTunnelIps({ ...link, sites: link.sites.filter((s) => s.id !== id) });

export function patchSite(link, id, patch) {
  const next = { ...patch };
  if ("name" in next) next.name = safeRouterName(next.name);
  return {
    ...link,
    sites: link.sites.map((s) => (s.id === id ? { ...s, ...next } : s)),
  };
}

// Convierte una sucursal en la central (pasa a sites[0]).
export function makeHub(link, id) {
  const site = link.sites.find((s) => s.id === id);
  if (!site) return link;
  return reconcileTunnelIps({
    ...link,
    sites: [site, ...link.sites.filter((s) => s.id !== id)],
  });
}

export function regenerateSiteKeys(link, id) {
  const keys = generateKeyPair();
  return patchSite(link, id, {
    privateKey: keys.privateKey,
    publicKey: keys.publicKey,
    psk: generatePresharedKey(),
  });
}

// --- Lo que ya hay en los routers ---

const scanOf = (site) => parseScan(site.scan);

// Todas las redes en uso: LAN declaradas + lo leído de cada router.
export const knownNetworks = (link) => [
  ...link.sites.flatMap(lansOf),
  ...link.sites
    .filter(hasScan)
    .flatMap((s) => usedNetworks(scanOf(s), ifaceOf(link)).map((u) => u.network)),
];

export const freeTransit = (link) => randomTransit(knownNetworks(link));

// Choques entre lo que vamos a crear y lo que ya existe en el router de
// `site`. Solo se puede saber si se leyó el router.
export function scanIssues(link, site) {
  const errors = [];
  const warnings = [];
  if (!hasScan(site)) return { errors, warnings };

  const scan = scanOf(site);
  const iface = ifaceOf(link);
  const used = usedNetworks(scan, iface);
  const clash = (net) => used.find((u) => cidrsOverlap(u.network, net));
  const transit = transitNetOf(link);

  // Si la interfaz existe y ya tiene nuestra IP de túnel, es este mismo enlace
  // ya instalado (se volvió a leer el router): no es un choque.
  const ours = scan.addresses.some(
    (a) => a.iface === iface && hostOf(a.address) === site.tunnelIp
  );
  if (!ours && scan.interfaces.some((n) => n.toLowerCase() === iface.toLowerCase()))
    errors.push(`Ya existe una interfaz llamada "${iface}" en este router. Cambia el nombre de la interfaz (pestaña Túnel).`);
  if (scan.wireguard.some((w) => w.name !== iface && String(w.port) === String(site.port)))
    errors.push(`El puerto ${site.port} ya lo usa otra WireGuard de este router. Genera otro con el dado.`);

  const t = transit && clash(transit);
  if (t)
    errors.push(`La red de tránsito ${transit} choca con ${t.network} (${t.where}). Pulsa "Buscar red libre" en la pestaña Túnel.`);

  for (const lan of remoteLansOf(link, site)) {
    const c = clash(lan);
    if (c && !lansOf(site).some((own) => cidrsOverlap(own, lan)))
      errors.push(`Este router ya tiene ${c.network} (${c.where}), que choca con la LAN remota ${lan}. Las LAN de las sedes deben ser distintas.`);
  }

  for (const lan of lansOf(site)) {
    if (!scan.addresses.some((a) => cidrsOverlap(a.network, lan)))
      warnings.push(`La LAN ${lan} no aparece entre las IPs de este router. ¿Seguro que es la red de esta sede?`);
  }

  if (site.wanType === "interface" && isReachable(site) && scan.interfaces.length &&
      !scan.interfaces.includes((site.wan || "").trim()))
    errors.push(`La interfaz WAN "${site.wan}" no existe en este router.`);

  return { errors, warnings };
}

// --- Validación ---

// Problemas de una sede, por campo, para marcar el input exacto.
export function siteFieldIssues(link, site) {
  const others = link.sites.filter((s) => s.id !== site.id);

  let name = "";
  if (!site.name) name = "Falta el nombre.";
  else if (others.some((s) => s.name.toLowerCase() === site.name.toLowerCase()))
    name = `Hay otra sede llamada "${site.name}".`;

  let publicHost = "";
  const host = (site.publicHost || "").trim();
  if (/\s/.test(host)) publicHost = "No puede tener espacios.";

  let port = "";
  const p = +site.port;
  if (!Number.isInteger(p) || p < 1 || p > 65535)
    port = "El puerto debe estar entre 1 y 65535.";

  let lans = "";
  const { valid, invalid } = parseLans(site.lans);
  const transit = transitNetOf(link);
  if (invalid.length)
    lans = `No son redes válidas: ${invalid.join(", ")}. Usa el formato 192.168.10.0/24.`;
  else {
    for (const lan of valid) {
      if (parseCidr(lan).prefix < 8) {
        lans = `${lan} es demasiado grande. Indica solo las redes locales de esta sede.`;
        break;
      }
      if (transit && cidrsOverlap(lan, transit)) {
        lans = `${lan} se solapa con la red de tránsito ${transit}.`;
        break;
      }
      const clash = others
        .flatMap((s) => lansOf(s).map((o) => ({ s, o })))
        .find(({ o }) => cidrsOverlap(lan, o));
      if (clash) {
        lans =
          lan === clash.o
            ? `${lan} también está en ${clash.s.name}. Las dos LAN deben ser distintas: renumera una (p. ej. ${suggestLan(link)}).`
            : `${lan} se solapa con ${clash.o} de ${clash.s.name}.`;
        break;
      }
    }
  }

  let wan = "";
  if (isReachable(site) && !(site.wan || "").trim())
    wan = "Indica la interfaz o lista WAN por la que llega la conexión.";

  let keys = "";
  if (!isValidWgKey(site.publicKey)) keys = "Las llaves no son válidas. Regenéralas.";

  return { name, publicHost, port, lans, wan, keys };
}

// Primera 192.168.X.0/24 que no usa ninguna sede (para sugerir al renumerar).
function suggestLan(link) {
  const used = link.sites.flatMap(lansOf);
  for (let x = 10; x < 255; x++) {
    const net = `192.168.${x}.0/24`;
    if (!used.some((u) => cidrsOverlap(u, net))) return net;
  }
  return "192.168.50.0/24";
}

export const siteIssues = (link, site) => [
  ...Object.values(siteFieldIssues(link, site)).filter(Boolean),
  ...scanIssues(link, site).errors,
];

// Informe global: `errors` bloquean los scripts; `warnings` son avisos.
export function validateLink(link) {
  const errors = [];
  const warnings = [];
  const { sites } = link;
  const hub = hubOf(link);
  const spokes = spokesOf(link);

  if (!ifaceOf(link)) errors.push("Falta el nombre de la interfaz WireGuard.");
  if (!isValidCidr(link.transit))
    errors.push("La red de tránsito no es un CIDR válido. Ej: 10.250.0.1/24.");
  const mtu = +link.mtu;
  if (!Number.isInteger(mtu) || mtu < 1280 || mtu > 1500)
    errors.push("El MTU debe estar entre 1280 y 1500 (1420 es lo habitual).");

  if (link.topology === TOPO_PTP && sites.length !== 2)
    errors.push("Un enlace punto a punto tiene exactamente 2 sedes.");
  if (sites.length < 2) errors.push("Añade al menos 2 sedes.");

  sites.forEach((site) => {
    siteIssues(link, site).forEach((issue) =>
      errors.push(`${site.name || "Sede sin nombre"}: ${issue}`)
    );
    if (isValidCidr(link.transit) && !site.tunnelIp)
      errors.push(
        `${site.name}: no quedan IPs libres en la red de tránsito. Usa una red más grande.`
      );
  });

  // Alcanzabilidad: en cada par central <-> sede, al menos uno debe poder
  // recibir conexiones.
  if (hub && link.topology === TOPO_HUB && spokes.length > 1 && !isReachable(hub)) {
    errors.push(
      `${hub.name} (central) necesita IP pública o dominio: todas las sucursales se conectan a ella.`
    );
  } else if (hub) {
    spokes
      .filter((s) => !isReachable(s) && !isReachable(hub))
      .forEach((s) =>
        errors.push(
          `Ni ${hub.name} ni ${s.name} tienen IP pública o dominio. Al menos uno debe ser alcanzable desde Internet (IP pública, DDNS o port-forward en el módem).`
        )
      );
  }

  sites.forEach((site) => {
    const host = (site.publicHost || "").trim();
    if (!lansOf(site).length)
      warnings.push(
        `${site.name} no tiene LAN: solo se conectará el router, sin redes detrás.`
      );
    if (isPrivateIp(host))
      warnings.push(
        `${site.name}: ${host} es una IP privada, no es alcanzable desde Internet. Si el router está detrás de un módem, configura el port-forward UDP ${site.port} y pon aquí la IP pública del módem.`
      );
    if (isReachable(site) && +site.port === 51820)
      warnings.push(
        `${site.name}: 51820 es el puerto por defecto de WireGuard y lo escanean los bots. Mejor uno aleatorio.`
      );
  });

  sites.forEach((site) =>
    scanIssues(link, site).warnings.forEach((w) => warnings.push(`${site.name}: ${w}`))
  );

  if (!link.usePsk)
    warnings.push("Sin PSK: pierdes la capa extra de resistencia post-cuántica.");

  return { errors, warnings };
}
