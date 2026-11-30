// Modelo del enlace: N routers MikroTik unidos por WireGuard. Lógica pura.
//
// sites[0] es el servidor ("central"): los demás equipos dependen de él. Con 2
// equipos es un enlace punto a punto; con más, una estrella donde el servidor
// puede reenviar el tráfico entre los clientes.
import {
  generateKeyPair,
  generatePresharedKey,
  isValidWgKey,
  randomPort,
} from "./wireguard";
import { safeRouterName } from "./names";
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

export const DEFAULT_MTU = "1420";
export const DEFAULT_IFACE = "wg-s2s";

// Red de tránsito aleatoria en 10.200.0.0 - 10.249.255.0: lejos de los
// rangos típicos de LAN (192.168.x, 10.0.x, 10.10.x). `avoid` son redes que
// ya existen (las LAN de los equipos).
export function randomTransit(avoid = []) {
  const b = new Uint8Array(2);
  for (let tries = 0; tries < 500; tries++) {
    crypto.getRandomValues(b);
    const candidate = `10.${200 + (b[0] % 50)}.${b[1]}.1/24`;
    if (!avoid.some((net) => cidrsOverlap(networkOf(candidate), net))) return candidate;
  }
  return `10.${200 + (b[0] % 50)}.${b[1]}.1/24`;
}

// Primer "Router-X" que no use ningún equipo.
function nextSiteName(sites) {
  const taken = new Set(sites.map((s) => s.name.toLowerCase()));
  for (let i = 0; ; i++) {
    const name = `Router-${i < 26 ? String.fromCharCode(65 + i) : i + 1}`;
    if (!taken.has(name.toLowerCase())) return name;
  }
}

export function createSite(seq, name, avoidPorts = []) {
  const keys = generateKeyPair();
  return {
    id: `s${seq}`,
    seq,
    name,
    privateKey: keys.privateKey,
    publicKey: keys.publicKey,
    // Preshared Key del enlace con el servidor (servidor <-> este equipo): la
    // usan los DOS routers del par. En el servidor no se usa. Se genera sola.
    psk: generatePresharedKey(),
    port: randomPort(avoidPorts),
    // IP pública o dominio (DDNS / mynetname). Vacío = detrás de NAT/CGNAT:
    // este equipo no recibe conexiones, solo las inicia.
    publicHost: "",
    lans: "",
    wanType: "list",
    wan: "WAN",
    allowMgmt: false,
    tunnelIp: "",
  };
}

export function createLink() {
  const a = createSite(1, "Router-A");
  const b = createSite(2, "Router-B", [a.port]);
  return reconcileTunnelIps({
    iface: DEFAULT_IFACE,
    transit: randomTransit(),
    mtu: DEFAULT_MTU,
    keepalive: true,
    usePsk: true,
    spokeToSpoke: true,
    nextSeq: 3,
    sites: [a, b],
  });
}

// --- Valores derivados ---

export const ifaceOf = (link) => link.iface || DEFAULT_IFACE;
export const hubOf = (link) => link.sites[0];
export const spokesOf = (link) => link.sites.slice(1);
export const isHubSite = (link, site) => link.sites[0]?.id === site.id;
export const isReachable = (site) => !!(site.publicHost || "").trim();
// Con exactamente 2 equipos es punto a punto; con más, estrella.
export const isPtp = (link) => link.sites.length === 2;
export const transitNetOf = (link) => networkOf(link.transit);
export const tunnelCidrOf = (link, site) =>
  `${site.tunnelIp}/${parseCidr(link.transit)?.prefix ?? 32}`;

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

// ¿El servidor reenvía tráfico entre los clientes?
export const relaysSpokes = (link) => link.spokeToSpoke && link.sites.length > 2;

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
// remotas que hay que enrutar por el túnel. En punto a punto el allowed-address
// lleva la red del túnel entera (como al hacerlo a mano en Winbox).
export function peersOf(link, site) {
  const hub = hubOf(link);
  const spokes = spokesOf(link);
  const ptp = isPtp(link);

  if (site.id === hub.id) {
    return spokes.map((s) =>
      peerTo(
        link,
        s,
        [ptp ? transitNetOf(link) : `${s.tunnelIp}/32`, ...lansOf(s)],
        lansOf(s),
        s.psk
      )
    );
  }

  const relay = relaysSpokes(link);
  const others = relay
    ? spokes.filter((s) => s.id !== site.id).flatMap(lansOf)
    : [];
  const routes = [...lansOf(hub), ...others];
  // La red del túnel siempre va en el Allowed Address del cliente: su único
  // peer es el servidor, así que no hay conflicto, y alcanza tanto la IP del
  // servidor como las de los demás clientes (si el servidor las reenvía).
  return [peerTo(link, hub, [transitNetOf(link), ...routes], routes, site.psk)];
}

export const remoteLansOf = (link, site) => [
  ...new Set(peersOf(link, site).flatMap((p) => p.routes)),
];

// Los routers donde se agregan las IP permitidas (LAN) de `site`, con el
// Allowed Address completo del peer que las lleva. Sirve para mostrar adónde
// va lo que se escribe en la ficha de un router.
export function receiversOf(link, site) {
  const mine = lansOf(site);
  if (!mine.length) return [];
  return link.sites
    .filter((t) => t.id !== site.id)
    .map((router) => {
      const peer = peersOf(link, router).find((p) => p.routes.some((r) => mine.includes(r)));
      return peer ? { router, allowed: peer.allowed } : null;
    })
    .filter(Boolean);
}

// Quién inicia la conexión entre dos equipos, para el mapa.
export function linkDirection(a, b) {
  const ra = isReachable(a);
  const rb = isReachable(b);
  if (ra && rb) return { kind: "both" };
  if (ra) return { kind: "to-a", from: b, to: a };
  if (rb) return { kind: "to-b", from: a, to: b };
  return { kind: "none" };
}

// --- Altas, bajas y cambios ---

// El servidor toma la primera IP de la red de tránsito. Los demás conservan su
// IP si sigue siendo válida (no romper lo ya desplegado) y solo se reasignan
// los que quedaron fuera o repetidos.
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
    nextSiteName(link.sites),
    link.sites.map((s) => s.port)
  );
  let next = reconcileTunnelIps({ ...link, nextSeq: seq + 1, sites: [...link.sites, site] });

  // Si la red del túnel se quedó sin IPs (un /30 solo admite 2 equipos), se
  // agranda sola conservando la IP del servidor. Así se pueden añadir equipos
  // sin tocar nada; hay que volver a pegar el script del servidor.
  const c = parseCidr(next.transit);
  if (c) {
    for (let prefix = c.prefix - 1; prefix >= 16 && next.sites.some((s) => !s.tunnelIp); prefix--) {
      next = reconcileTunnelIps({ ...next, transit: `${c.ip}/${prefix}` });
    }
  }
  return next;
}

// Siempre quedan al menos 2 routers (un túnel necesita dos extremos). Si se
// elimina el servidor, pasa a serlo el primero que tenga IP pública (los demás
// se conectan a él), o si no hay, el siguiente.
export function removeSite(link, id) {
  if (link.sites.length <= 2) return link;
  const rest = link.sites.filter((s) => s.id !== id);
  if (link.sites[0].id === id) {
    const i = rest.findIndex(isReachable);
    if (i > 0) rest.unshift(...rest.splice(i, 1));
  }
  return reconcileTunnelIps({ ...link, sites: rest });
}

export function patchSite(link, id, patch) {
  const next = { ...patch };
  if ("name" in next) next.name = safeRouterName(next.name);
  return {
    ...link,
    sites: link.sites.map((s) => (s.id === id ? { ...s, ...next } : s)),
  };
}

// Convierte un equipo en el servidor (pasa a sites[0]).
export function makeHub(link, id) {
  const site = link.sites.find((s) => s.id === id);
  if (!site) return link;
  return reconcileTunnelIps({
    ...link,
    sites: [site, ...link.sites.filter((s) => s.id !== id)],
  });
}

// Solo el par de llaves del equipo; la PSK de cada enlace se regenera aparte.
export function regenerateSiteKeys(link, id) {
  const keys = generateKeyPair();
  return patchSite(link, id, { privateKey: keys.privateKey, publicKey: keys.publicKey });
}

// Nueva PSK para el enlace entre el servidor y el cliente `id`.
export const regeneratePsk = (link, id) => patchSite(link, id, { psk: generatePresharedKey() });

// Los enlaces del servidor con cada cliente, con la PSK que comparten.
export const pairsOf = (link) =>
  spokesOf(link).map((client) => ({ id: client.id, server: hubOf(link), client, psk: client.psk }));

// Cuántos equipos caben en la red del túnel (sin red ni broadcast).
export function capacityOf(link) {
  const c = parseCidr(link.transit);
  if (!c) return 0;
  if (c.prefix === 32) return 0;
  if (c.prefix === 31) return 2;
  return 2 ** (32 - c.prefix) - 2;
}

export const freeTransit = (link) => randomTransit(link.sites.flatMap(lansOf));

// --- Validación ---

// Primera 192.168.X.0/24 que no usa ningún equipo (para sugerir al renumerar).
export function suggestLan(link) {
  const used = link.sites.flatMap(lansOf);
  for (let x = 10; x < 255; x++) {
    const net = `192.168.${x}.0/24`;
    if (!used.some((u) => cidrsOverlap(u, net))) return net;
  }
  return "192.168.50.0/24";
}

// Problema de UNA red de `site` (para marcar su chip en rojo), o "".
export function lanChipIssue(link, site, net) {
  const c = parseCidr(net);
  if (!c) return "No es una red válida.";
  if (c.prefix < 8) return "Demasiado grande: indica solo las redes locales de este router.";
  const transit = transitNetOf(link);
  if (transit && cidrsOverlap(net, transit)) return `Choca con la red del túnel ${transit}.`;
  const other = link.sites.find((s) => s.id !== site.id && lansOf(s).some((l) => cidrsOverlap(l, net)));
  return other ? `Choca con las IP permitidas de ${other.name}.` : "";
}

// Problemas de un equipo, por campo, para marcar el input exacto.
export function siteFieldIssues(link, site) {
  const others = link.sites.filter((s) => s.id !== site.id);

  let name = "";
  if (!site.name) name = "Falta el nombre.";
  else if (others.some((s) => s.name.toLowerCase() === site.name.toLowerCase()))
    name = `Hay otro equipo llamado "${site.name}".`;

  let publicHost = "";
  if (/\s/.test((site.publicHost || "").trim())) publicHost = "No puede tener espacios.";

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
        lans = `${lan} es demasiado grande. Indica solo las redes locales de este equipo.`;
        break;
      }
      if (transit && cidrsOverlap(lan, transit)) {
        lans = `${lan} se solapa con la red del túnel ${transit}.`;
        break;
      }
      const clash = others
        .flatMap((s) => lansOf(s).map((o) => ({ s, o })))
        .find(({ o }) => cidrsOverlap(lan, o));
      if (clash) {
        lans =
          lan === clash.o
            ? `${lan} también está en ${clash.s.name}. Las LAN deben ser distintas: renumera una (p. ej. ${suggestLan(link)}).`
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

export const siteIssues = (link, site) =>
  Object.values(siteFieldIssues(link, site)).filter(Boolean);

// Informe global. `errors` bloquean los scripts; `warnings` son avisos. Los
// errores se reparten por paso del asistente (túnel, routers, llaves) para
// saber hasta dónde se puede avanzar.
export function validateLink(link) {
  const tunnelErrors = [];
  const deviceErrors = [];
  const keyErrors = [];
  const warnings = [];
  const { sites } = link;
  const hub = hubOf(link);
  const spokes = spokesOf(link);

  if (!ifaceOf(link)) tunnelErrors.push("Falta el nombre de la interfaz WireGuard.");
  if (!isValidCidr(link.transit))
    tunnelErrors.push("La red del túnel no es un CIDR válido. Ej: 10.250.0.1/24.");
  const mtu = +link.mtu;
  if (!Number.isInteger(mtu) || mtu < 1280 || mtu > 1500)
    tunnelErrors.push("El MTU debe estar entre 1280 y 1500 (1420 es lo habitual).");
  if (sites.length < 2) deviceErrors.push("Añade al menos 2 routers.");

  sites.forEach((site) => {
    const who = site.name || "Router sin nombre";
    const { keys, ...fields } = siteFieldIssues(link, site);
    Object.values(fields)
      .filter(Boolean)
      .forEach((issue) => deviceErrors.push(`${who}: ${issue}`));
    if (isValidCidr(link.transit) && !site.tunnelIp)
      tunnelErrors.push(
        `${who}: no quedan IPs libres en la red del túnel. Usa una red más grande.`
      );
    if (keys) keyErrors.push(`${who}: ${keys}`);
  });

  // Cada enlace servidor <-> cliente comparte una PSK: debe existir y ser válida.
  if (link.usePsk)
    pairsOf(link).forEach(({ client, server }) => {
      if (!isValidWgKey(client.psk))
        keyErrors.push(
          `La Preshared Key entre ${server.name} y ${client.name} no es válida. Regenérala.`
        );
    });

  // Alcanzabilidad: en cada par servidor <-> cliente, al menos uno debe poder
  // recibir conexiones.
  if (hub && sites.length > 2 && !isReachable(hub)) {
    deviceErrors.push(
      `${hub.name} (servidor) necesita IP pública o dominio: todos los demás se conectan a él.`
    );
  } else if (hub) {
    spokes
      .filter((s) => !isReachable(s) && !isReachable(hub))
      .forEach((s) =>
        deviceErrors.push(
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
        `${site.name}: ${host} es una IP privada, no es alcanzable desde Internet. Si el router está detrás de un módem, haz port-forward UDP ${site.port} y pon aquí la IP pública del módem.`
      );
    if (isReachable(site) && +site.port === 51820)
      warnings.push(
        `${site.name}: 51820 es el puerto por defecto de WireGuard y lo escanean los bots. Mejor uno aleatorio.`
      );
  });

  if (!link.usePsk)
    warnings.push("Sin Preshared Key: pierdes la capa extra de resistencia post-cuántica.");

  return {
    errors: [...tunnelErrors, ...deviceErrors, ...keyErrors],
    tunnelErrors,
    deviceErrors,
    keyErrors,
    warnings,
  };
}
