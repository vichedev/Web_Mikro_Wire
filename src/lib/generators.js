// Generadores de configuración de los cuatro modos: punto a punto (MikroTik),
// punto multipunto (MikroTik hub & spoke), Debian ↔ MikroTik y Debian ↔
// Debian. Lógica pura, sin React: cada build* valida los datos y devuelve los
// textos, o lanza un Error con el mensaje para el usuario. IPv4 y rutas
// estáticas.
import { generateKeyPair, generatePresharedKey, isValidWgKey } from "./wireguard";

export const IFACE_RE = /^[a-zA-Z0-9_-]{1,15}$/;

// --- Claves y puertos ---

export const newKeys = () => {
  const { privateKey, publicKey } = generateKeyPair();
  return { priv: privateKey, pub: publicKey };
};
export const newPsk = generatePresharedKey;
export const isKey = (k) => isValidWgKey((k || "").trim());

// Puerto UDP aleatorio en el rango dinámico 49152–65535, distinto del anterior.
export function randomHighPort(previous) {
  let port;
  do {
    port = 49152 + (crypto.getRandomValues(new Uint16Array(1))[0] & 16383);
  } while (port === Number(previous));
  return String(port);
}

// --- IPv4 ---

export function validateEndpoint(s) {
  if (
    !/^(?:0|[1-9][0-9]{0,2})(?:\.(?:0|[1-9][0-9]{0,2})){3}$/.test(s) ||
    s.split(".").some((x) => Number(x) > 255)
  )
    throw Error("Endpoint público inválido: ingresa una dirección IPv4, no un dominio.");
}

function ipnum(s) {
  const a = s.split(".");
  if (a.length !== 4 || a.some((x) => !/^\d{1,3}$/.test(x) || +x > 255))
    throw Error("IPv4 inválida: " + s);
  return a.reduce((n, x) => n * 256 + Number(x), 0);
}

// "10.0.0.1/30" -> { ip, n (la IP), lo (red), hi (broadcast) }
export function cidr(s) {
  const [ip, p, ...rest] = (s || "").trim().split("/");
  if (rest.length || !/^\d{1,2}$/.test(p || "") || +p > 32) throw Error("CIDR inválido: " + s);
  const n = ipnum(ip);
  const size = 2 ** (32 - Number(p));
  const lo = Math.floor(n / size) * size;
  return { ip, n, lo, hi: lo + size - 1 };
}

export const intToIp = (n) => [24, 16, 8, 0].map((b) => Math.floor(n / 2 ** b) % 256).join(".");

// IP sin prefijo para mostrar, aunque el CIDR aún no sea válido.
export const hostLabel = (s) => (s || "").trim().split("/")[0] || "—";

export const splitNets = (text) =>
  (text || "")
    .split(/[,\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

// Redes en forma canónica (dirección de red): 192.168.1.0/24, no 192.168.1.5/24.
export const canonicalNets = (text) =>
  splitNets(text).map((s) => {
    const c = cidr(s);
    if (c.n !== c.lo) throw Error("Red no canónica: " + s);
    return s;
  });

function assertNoOverlap(ranges, message) {
  for (let i = 0; i < ranges.length; i++)
    for (let j = i + 1; j < ranges.length; j++)
      if (ranges[i].lo <= ranges[j].hi && ranges[j].lo <= ranges[i].hi) throw Error(message);
}

// Dos IP distintas y utilizables de la misma subred de túnel (en /31 valen las dos).
const tunnelPairOk = (a, b) =>
  !(a.lo !== b.lo || a.hi !== b.hi || a.n === b.n || a.hi === a.lo ||
    (a.hi - a.lo > 1 && [a.n, b.n].some((x) => x === a.lo || x === a.hi)));

// Ejecuta un build* y devuelve { ok, ...resultado } o { ok: false, message }.
export function attempt(build, state, okMessage) {
  try {
    return { ok: true, message: okMessage, ...build(state) };
  } catch (e) {
    return { ok: false, message: e.message };
  }
}

// --- MikroTik ---

// Regla input UDP arriba del todo para que gane a los "drop". place-before=0
// falla con la tabla vacía; en ese caso se añade sin más.
const mikrotikFirewall = (port, name, indent = " ") =>
  `:if ([:len [/ip firewall filter find]] > 0) do={\n${indent}/ip firewall filter add chain=input action=accept protocol=udp dst-port=${port} place-before=0 comment="WireGuard - ${name}"\n} else={\n${indent}/ip firewall filter add chain=input action=accept protocol=udp dst-port=${port} comment="WireGuard - ${name}"\n}`;

// --- Debian 13 (wg-quick) ---

function debianConf({ address, priv, listen, port, peerPub, psk, allowed, endpoint }) {
  return `[Interface]\nAddress = ${address}\nPrivateKey = ${priv}\n${listen ? "ListenPort = " + port + "\n" : ""}\n[Peer]\nPublicKey = ${peerPub}\nPresharedKey = ${psk}\nAllowedIPs = ${allowed.join(", ")}\n${listen ? "" : "Endpoint = " + endpoint + ":" + port + "\nPersistentKeepalive = 25\n"}`;
}

// Instalador: no sobrescribe una interfaz ni un archivo existentes.
function debianInstaller({ name, conf, installed, forward, listen, port }) {
  return `#!/bin/bash
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo 'Ejecutar como root'; exit 1; }
umask 077
${installed ? "" : "apt-get update\napt-get install -y wireguard-tools iproute2\n"}command -v wg >/dev/null
command -v wg-quick >/dev/null
command -v ip >/dev/null
install -d -m 700 /etc/wireguard
[ ! -e /etc/wireguard/${name}.conf ] && ! ip link show dev ${name} >/dev/null 2>&1 || { echo 'Interfaz o archivo existente; no se sobrescribe'; exit 1; }
( set -o noclobber; cat > /etc/wireguard/${name}.conf <<'WG_CONFIG'
${conf}WG_CONFIG
)
${forward ? "printf 'net.ipv4.ip_forward=1\\n' > /etc/sysctl.d/90-wireguard-forward.conf\nsysctl -p /etc/sysctl.d/90-wireguard-forward.conf\n" : ""}systemctl enable --now wg-quick@${name}.service
wg show ${name}
${listen ? "# Permitir UDP " + port + " en el firewall existente si aplica.\n" : ""}# Revisar forwarding y rutas de retorno en los gateways LAN.
`;
}

// --- Punto a punto: MikroTik A (servidor) ↔ MikroTik B (peer) ---
// state: name, port, keep, endpoint, ipA, ipB, netA, netB, privA, pubA, privB, pubB, psk

export function buildPtp(s) {
  const name = s.name.trim();
  const port = Number(s.port.trim());
  const keep = Number(s.keep.trim());
  const ep = s.endpoint.trim();
  if (!IFACE_RE.test(name)) throw Error("Nombre de interfaz inválido (máximo 15 caracteres).");
  if (!Number.isInteger(port) || port < 1 || port > 65535 || !Number.isInteger(keep) || keep < 0 || keep > 65535)
    throw Error("Puerto o keepalive inválido.");
  validateEndpoint(ep);
  const a = cidr(s.ipA);
  const b = cidr(s.ipB);
  if (
    a.n === b.n || a.lo !== b.lo || a.hi !== b.hi ||
    a.n === a.lo || b.n === b.lo || a.n === a.hi || b.n === b.hi
  ) {
    if (!(a.hi - a.lo === 1 && a.lo === b.lo && a.n !== b.n))
      throw Error("Usa dos IP distintas y utilizables de la misma subred de túnel.");
  }
  const nets = { A: splitNets(s.netA), B: splitNets(s.netB) };
  assertNoOverlap([a, ...nets.A.map(cidr), ...nets.B.map(cidr)], "Hay redes solapadas.");
  for (const x of ["A", "B"])
    for (const k of ["priv", "pub"]) if (!isKey(s[k + x])) throw Error("Clave inválida en extremo " + x);
  if (!isKey(s.psk)) throw Error("PSK inválida.");

  const psk = s.psk.trim();
  const out = {};
  for (const x of ["A", "B"]) {
    const y = x === "A" ? "B" : "A";
    const peer = cidr(s["ip" + y]).ip;
    const remote = nets[y];
    const allowed = [peer + "/32", ...remote].join(",");
    const client = x === "B";
    let text =
      `/interface/wireguard/add name=${name} private-key="${s["priv" + x].trim()}"${client ? "" : " listen-port=" + port}\n` +
      `/ip/address/add address=${s["ip" + x].trim()} interface=${name}\n` +
      `/interface/wireguard/peers/add interface=${name} public-key="${s["pub" + y].trim()}" allowed-address=${allowed} preshared-key="${psk}"${client ? " endpoint-address=" + ep + " endpoint-port=" + port + " persistent-keepalive=" + keep + "s" : ""}\n` +
      remote.map((n) => `/ip/route/add dst-address=${n} gateway=${peer}`).join("\n");
    if (!client)
      text += "\n\n# Permitir WireGuard antes de las reglas de bloqueo\n" + mikrotikFirewall(port, name, "    ");
    out[x] = text;
  }
  return out;
}

// --- Punto multipunto: concentrador MikroTik + N sedes MikroTik ---
// state: name, endpoint, port, ip, nets, inter, priv, pub, peers[{ id, label, ip, nets, priv, pub, psk }]

// Primera IP libre de la subred del concentrador para una sede nueva.
export function nextPeerIp(hubIp, peers) {
  const c = cidr(hubIp);
  const used = new Set(
    peers.map((p) => {
      try {
        return cidr(p.ip).n;
      } catch {
        return -1;
      }
    })
  );
  let n = c.lo + 1;
  while (n < c.hi && (n === c.n || used.has(n))) n++;
  if (n >= c.hi) throw Error("No quedan IP utilizables en la subred.");
  return `${intToIp(n)}/${hubIp.trim().split("/")[1]}`;
}

// Problema de cada sede, por id, para señalarla en la lista. Es la misma
// validación que buildMp, pero atribuida al peer culpable: con 50 sedes hay
// que saber cuál revisar.
export function mpPeerIssues(s) {
  const issues = {};
  let a;
  try {
    a = cidr(s.ip);
  } catch {
    return issues;
  }
  const taken = [{ r: a, who: "la red del túnel" }];
  try {
    taken.push(...canonicalNets(s.nets).map((n) => ({ r: cidr(n), who: "el concentrador" })));
  } catch {
    // El error del concentrador se muestra en su propia tarjeta.
  }
  const ips = new Map([[a.n, "el concentrador"]]);
  for (const p of s.peers) {
    const who = p.label?.trim() || `Peer ${p.id}`;
    try {
      const ip = cidr(p.ip);
      if (ip.lo !== a.lo || ip.hi !== a.hi || ip.n <= a.lo || ip.n >= a.hi)
        throw Error("IP fuera de la subred del túnel.");
      if (ips.has(ip.n)) throw Error(`IP repetida con ${ips.get(ip.n)}.`);
      ips.set(ip.n, who);
      for (const n of canonicalNets(p.nets)) {
        const r = cidr(n);
        const clash = taken.find((t) => t.r.lo <= r.hi && r.lo <= t.r.hi);
        if (clash) throw Error(`${n} se solapa con ${clash.who}.`);
        taken.push({ r, who });
      }
    } catch (e) {
      issues[p.id] = e.message;
    }
  }
  return issues;
}

export function buildMp(s) {
  const name = s.name.trim();
  const ep = s.endpoint.trim();
  const port = Number(s.port.trim());
  const a = cidr(s.ip);
  const an = canonicalNets(s.nets);
  if (!IFACE_RE.test(name) || !Number.isInteger(port) || port < 1 || port > 65535)
    throw Error("Revisa interfaz y puerto.");
  validateEndpoint(ep);
  if (a.n <= a.lo || a.n >= a.hi) throw Error("IP del concentrador no utilizable.");
  const used = new Set([a.n]);
  const ranges = [a, ...an.map(cidr)];
  const peers = s.peers.map((p) => {
    const ip = cidr(p.ip);
    const nets = canonicalNets(p.nets);
    if (ip.lo !== a.lo || ip.hi !== a.hi || ip.n <= a.lo || ip.n >= a.hi || used.has(ip.n))
      throw Error("IP de peer duplicada o fuera de subred: " + ip.ip);
    used.add(ip.n);
    ranges.push(...nets.map(cidr));
    return { ...p, tunnelIp: ip.ip, addr: p.ip.trim(), netList: nets };
  });
  assertNoOverlap(ranges, "Redes solapadas.");

  const base = (priv, addr, server) =>
    `/interface/wireguard/add name=${name} private-key="${priv}"${server ? " listen-port=" + port : ""}\n/ip/address/add address=${addr} interface=${name}\n`;
  const block = (pub, psk, ips, remote, client) =>
    `/interface/wireguard/peers/add interface=${name} public-key="${pub}" preshared-key="${psk}" allowed-address=${ips.join(",")}${client ? " endpoint-address=" + ep + " endpoint-port=" + port + " persistent-keepalive=25s" : ""}\n` +
    ips
      .filter((n) => n !== remote + "/32")
      .map((n) => `/ip/route/add dst-address=${n} gateway=${remote}\n`)
      .join("");

  let hub = base(s.priv, s.ip.trim(), true);
  for (const p of peers) hub += block(p.pub, p.psk, [p.tunnelIp + "/32", ...p.netList], p.tunnelIp, false);
  hub += "\n" + mikrotikFirewall(port, name);

  const spokes = {};
  for (const p of peers) {
    const others = s.inter
      ? peers.filter((q) => q.id !== p.id).flatMap((q) => [q.tunnelIp + "/32", ...q.netList])
      : [];
    spokes[p.id] = base(p.priv, p.addr, false) + block(s.pub, p.psk, [a.ip + "/32", ...an, ...others], a.ip, true);
  }
  return { hub, spokes };
}

// --- Debian ↔ MikroTik ---
// state: server ("debian" | "mikrotik"), name, endpoint, port, psk, installed,
// forward, d { ip, nets, priv, pub }, m { ip, nets, priv, pub }

export function buildMix(s) {
  const ds = s.server === "debian";
  const n = s.name.trim();
  const ep = s.endpoint.trim();
  const p = Number(s.port.trim());
  const d = cidr(s.d.ip);
  const m = cidr(s.m.ip);
  const dn = canonicalNets(s.d.nets);
  const mn = canonicalNets(s.m.nets);
  const ps = s.psk.trim();
  if (!IFACE_RE.test(n)) throw Error("Interfaz inválida.");
  validateEndpoint(ep);
  if (!Number.isInteger(p) || p < 1 || p > 65535) throw Error("Puerto inválido.");
  if (!tunnelPairOk(d, m)) throw Error("IPs del túnel incompatibles.");
  assertNoOverlap([d, ...dn.map(cidr), ...mn.map(cidr)], "Redes solapadas.");
  for (const k of [s.d.priv, s.d.pub, s.m.priv, s.m.pub, ps])
    if (!isKey(k)) throw Error("Claves no disponibles. Genera todas las claves.");

  const conf = debianConf({
    address: s.d.ip.trim(),
    priv: s.d.priv,
    listen: ds,
    port: p,
    peerPub: s.m.pub,
    psk: ps,
    allowed: [m.ip + "/32", ...mn],
    endpoint: ep,
  });
  const sh = debianInstaller({ name: n, conf, installed: s.installed, forward: s.forward, listen: ds, port: p });
  let rsc =
    `/interface/wireguard/add name=${n} private-key="${s.m.priv}"${ds ? "" : " listen-port=" + p}\n` +
    `/ip/address/add address=${s.m.ip.trim()} interface=${n}\n` +
    `/interface/wireguard/peers/add interface=${n} public-key="${s.d.pub}" preshared-key="${ps}" allowed-address=${[d.ip + "/32", ...dn].join(",")}${ds ? " endpoint-address=" + ep + " endpoint-port=" + p + " persistent-keepalive=25s" : ""}\n` +
    dn.map((x) => `/ip/route/add dst-address=${x} gateway=${d.ip}`).join("\n");
  if (!ds) rsc += "\n" + mikrotikFirewall(p, n);
  return { sh, rsc, conf };
}

// --- Debian ↔ Debian ---
// state: server ("A" | "B"), name, endpoint, port, psk,
// A / B { ip, nets, priv, pub, installed, forward }

export function buildDd(s) {
  const n = s.name.trim();
  const ep = s.endpoint.trim();
  const p = Number(s.port.trim());
  const a = cidr(s.A.ip);
  const b = cidr(s.B.ip);
  const an = canonicalNets(s.A.nets);
  const bn = canonicalNets(s.B.nets);
  if (!IFACE_RE.test(n)) throw Error("Interfaz inválida.");
  validateEndpoint(ep);
  if (!Number.isInteger(p) || p < 1 || p > 65535) throw Error("Puerto inválido.");
  if (!tunnelPairOk(a, b)) throw Error("IPs del túnel incompatibles.");
  assertNoOverlap([a, ...an.map(cidr), ...bn.map(cidr)], "Redes solapadas.");
  for (const k of [s.A.priv, s.A.pub, s.B.priv, s.B.pub, s.psk])
    if (!isKey(k)) throw Error("Claves no disponibles. Genera todas las claves.");

  const out = {};
  for (const x of ["A", "B"]) {
    const y = x === "A" ? "B" : "A";
    const listen = x === s.server;
    const conf = debianConf({
      address: s[x].ip.trim(),
      priv: s[x].priv,
      listen,
      port: p,
      peerPub: s[y].pub,
      psk: s.psk.trim(),
      allowed: [cidr(s[y].ip).ip + "/32", ...(x === "A" ? bn : an)],
      endpoint: ep,
    });
    out[x] = {
      conf,
      sh: debianInstaller({ name: n, conf, installed: s[x].installed, forward: s[x].forward, listen, port: p }),
    };
  }
  return out;
}
