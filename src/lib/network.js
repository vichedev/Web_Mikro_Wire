// Utilidades IPv4 puras (sin React), compartidas por el servidor y los usuarios.

export const isValidIp = (ip) => {
  const parts = (ip || "").trim().split(".");
  return (
    parts.length === 4 &&
    parts.every((p) => /^\d{1,3}$/.test(p) && +p <= 255)
  );
};

export const isValidCidr = (cidr) => {
  const [ip, prefix, extra] = (cidr || "").trim().split("/");
  return (
    extra === undefined &&
    /^\d{1,2}$/.test(prefix || "") &&
    +prefix <= 32 &&
    isValidIp(ip)
  );
};

export const ipToInt = (ip) =>
  ip.split(".").reduce((acc, octet) => acc * 256 + parseInt(octet, 10), 0);

export const intToIp = (n) =>
  [
    Math.floor(n / 16777216) % 256,
    Math.floor(n / 65536) % 256,
    Math.floor(n / 256) % 256,
    n % 256,
  ].join(".");

const maskOf = (prefix) =>
  prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;

export const parseCidr = (cidr) => {
  if (!isValidCidr(cidr)) return null;
  const [ip, p] = cidr.trim().split("/");
  const prefix = +p;
  const mask = maskOf(prefix);
  const addr = ipToInt(ip);
  const net = (addr & mask) >>> 0;
  const broadcast = (net | (~mask >>> 0)) >>> 0;
  return { ip, addr, prefix, net, broadcast };
};

// "10.0.0.5/32" -> "10.0.0.5"
export const hostOf = (value) => (value || "").trim().split("/")[0];

// Dirección de red real respetando el prefijo: 10.0.0.1/24 -> 10.0.0.0/24
export const networkOf = (cidr) => {
  const c = parseCidr(cidr);
  return c ? `${intToIp(c.net)}/${c.prefix}` : "";
};

// Acepta "10.0.0.5" o "10.0.0.5/32"
const asCidr = (value) => {
  const v = (value || "").trim();
  return v.includes("/") ? v : `${v}/32`;
};

export const cidrsOverlap = (a, b) => {
  const x = parseCidr(asCidr(a));
  const y = parseCidr(asCidr(b));
  if (!x || !y) return false;
  const mask = maskOf(Math.min(x.prefix, y.prefix));
  return ((x.addr & mask) >>> 0) === ((y.addr & mask) >>> 0);
};

// ¿Es `ip` un host asignable dentro de la subred del gateway? Excluye la
// dirección de red, el broadcast y el propio gateway.
export const isUsableHost = (ip, gatewayCidr) => {
  const c = parseCidr(gatewayCidr);
  if (!c || !isValidIp(ip)) return false;
  const n = ipToInt(ip);
  if (n < c.net || n > c.broadcast || n === c.addr) return false;
  if (c.prefix < 31 && (n === c.net || n === c.broadcast)) return false;
  return true;
};

// Primera IP libre de la subred del gateway (como /32), saltando red,
// broadcast, el propio gateway y cualquier IP ya ocupada.
export const nextFreeIp = (gatewayCidr, taken = []) => {
  const c = parseCidr(gatewayCidr);
  if (!c) return "";
  const used = new Set(
    taken.map(hostOf).filter(isValidIp).map(ipToInt)
  );
  for (let n = c.net; n <= c.broadcast; n++) {
    const ip = intToIp(n);
    if (!used.has(n) && isUsableHost(ip, gatewayCidr)) return `${ip}/32`;
  }
  return "";
};

export const splitList = (text) =>
  (text || "")
    .split(/[\s,;]+/)
    .map((x) => x.trim())
    .filter(Boolean);

// Extrae todas las IPv4 (con o sin prefijo) de un texto libre. Permite pegar
// tal cual la salida de `/interface/wireguard/peers/print` del MikroTik.
export const extractIps = (text) =>
  ((text || "").match(/\b\d{1,3}(?:\.\d{1,3}){3}(?:\/\d{1,2})?\b/g) || []).filter(
    (x) => isValidIp(hostOf(x))
  );

const PRIVATE_RANGES = [
  "10.0.0.0/8",
  "172.16.0.0/12",
  "192.168.0.0/16",
  "100.64.0.0/10",
  "127.0.0.0/8",
];

// Un Endpoint privado (o de CGNAT) no es alcanzable desde Internet: es el
// error de configuración más habitual.
export const isPrivateIp = (ip) =>
  isValidIp(ip) && PRIVATE_RANGES.some((range) => cidrsOverlap(ip, range));
