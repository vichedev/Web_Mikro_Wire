// Datos del túnel de cada router (tal como los ve Winbox) y comprobación de su
// estado real a partir de lo que responde el MikroTik. Lógica pura, sin React.
//
// En RouterOS v7 el túnel son dos piezas:
//   - Interfaz: name, listen-port, mtu, private-key y public-key (esta la
//     calcula el router a partir de la privada).
//   - Peer: public-key del OTRO lado, allowed-address, preshared-key y, solo en
//     quien inicia, endpoint-address / endpoint-port. Además el router rellena
//     solos current-endpoint-address, current-endpoint-port y last-handshake.
import { isValidWgKey } from "./wireguard";
import { ifaceOf, isHubSite, isReachable, peersOf, tunnelCidrOf } from "./site";

export const ROLE_SERVER = "server";
export const ROLE_CLIENT = "client";
export const ROLE_LABEL = { [ROLE_SERVER]: "Servidor", [ROLE_CLIENT]: "Cliente" };

// Servidor = el lado al que se conectan (escucha). Cliente = el que inicia.
// Con más de 2 equipos el servidor es el primero. En punto a punto lo es el
// que tiene IP pública; si los dos la tienen, el primero.
export function connectionRole(link, site) {
  if (link.sites.length > 2) return isHubSite(link, site) ? ROLE_SERVER : ROLE_CLIENT;
  const other = link.sites.find((s) => s.id !== site.id);
  if (!other) return ROLE_SERVER;
  const mine = isReachable(site);
  if (mine !== isReachable(other)) return mine ? ROLE_SERVER : ROLE_CLIENT;
  return link.sites[0].id === site.id ? ROLE_SERVER : ROLE_CLIENT;
}

// Lo que lleva el router de `site`: la interfaz y un peer por cada sede con la
// que conecta. Son exactamente los valores del script de instalación.
export function tunnelDetails(link, site) {
  return {
    iface: {
      name: ifaceOf(link),
      listenPort: String(site.port),
      mtu: String(link.mtu),
      address: tunnelCidrOf(link, site),
      publicKey: site.publicKey,
      privateKey: site.privateKey,
    },
    peers: peersOf(link, site).map((p) => ({
      id: p.remote.id,
      name: p.remote.name,
      publicKey: p.remote.publicKey,
      allowedAddress: p.allowed.join(","),
      presharedKey: p.psk,
      endpointAddress: p.endpoint?.host ?? "",
      endpointPort: p.endpoint ? String(p.endpoint.port) : "",
      keepalive: p.keepalive ? "25s" : "",
    })),
  };
}

// --- Estado real del túnel ---

// WireGuard renegocia la sesión cada ~2 min mientras hay tráfico y la descarta
// a los 3 min sin handshake nuevo.
export const FRESH_HANDSHAKE_SECONDS = 180;

// Solo lee. Una línea por interfaz ("wgif|nombre|public-key|puerto") y una por
// peer ("peer|public-key|current-endpoint-address|current-endpoint-port|
// last-handshake|rx|tx"). Con `print as-value` un valor ausente (p. ej. el
// last-handshake de un peer que nunca conectó) queda vacío en vez de fallar.
export const statusCommand = (iface) =>
  [
    `:foreach i in=[/interface/wireguard/print as-value where name="${iface}"] do={:put ("wgif|" . ($i->"name") . "|" . ($i->"public-key") . "|" . ($i->"listen-port"))}`,
    `:foreach p in=[/interface/wireguard/peers/print as-value where interface="${iface}"] do={:put ("peer|" . ($p->"public-key") . "|" . ($p->"current-endpoint-address") . "|" . ($p->"current-endpoint-port") . "|" . ($p->"last-handshake") . "|" . ($p->"rx") . "|" . ($p->"tx"))}`,
  ].join("; ");

const clean = (v) => (!v || v === "nil" ? "" : v);

// Si el usuario pega también el eco del comando, esas líneas no llevan una
// llave válida y se descartan.
export function parseTunnelStatus(text) {
  const interfaces = [];
  const peers = [];
  for (const raw of (text || "").split(/\r?\n/)) {
    const m = raw.match(/(wgif|peer)\|(.*)$/);
    if (!m) continue;
    const f = m[2].split("|").map((x) => x.trim());
    if (m[1] === "wgif") {
      if (f[0] && isValidWgKey(f[1]))
        interfaces.push({ name: f[0], publicKey: f[1], port: clean(f[2]) });
    } else if (isValidWgKey(f[0])) {
      peers.push({
        publicKey: f[0],
        address: clean(f[1]),
        port: clean(f[2]),
        handshake: clean(f[3]),
        rx: clean(f[4]),
        tx: clean(f[5]),
      });
    }
  }
  return { interfaces, peers, recognized: interfaces.length + peers.length > 0 };
}

// Tiempo de RouterOS a segundos. Acepta "1m23s", "1w2d3h4m5s" y "00:01:23" /
// "1d02:03:04". Devuelve null si está vacío o no se entiende.
export function parseRosDuration(text) {
  const s = (text || "").trim();
  if (!s) return null;
  const n = (v) => Number(v || 0);
  let m = s.match(/^(?:(\d+)w)?(?:(\d+)d)?(?:(\d+)h)?(?:(\d+)m(?!s))?(?:(\d+)s)?(?:\d+ms)?$/);
  if (m) return n(m[1]) * 604800 + n(m[2]) * 86400 + n(m[3]) * 3600 + n(m[4]) * 60 + n(m[5]);
  m = s.match(/^(?:(\d+)w)?(?:(\d+)d)?(\d{1,2}):(\d{2}):(\d{2})(?:\.\d+)?$/);
  if (m) return n(m[1]) * 604800 + n(m[2]) * 86400 + n(m[3]) * 3600 + n(m[4]) * 60 + n(m[5]);
  return null;
}

export function formatAge(seconds) {
  if (seconds === null || seconds === undefined) return "";
  if (seconds < 60) return `${seconds} s`;
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (d) return `${d} d ${h} h`;
  if (h) return `${h} h ${m} min`;
  return `${m} min ${s} s`;
}

export function formatBytes(value) {
  const n = Number(value);
  if (value === "" || !Number.isFinite(n)) return "";
  if (n < 1024) return `${n} B`;
  const units = ["KiB", "MiB", "GiB", "TiB"];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(v < 10 ? 2 : 1)} ${units[i]}`;
}

// Compara lo que respondió el router con lo que la app espera para `site`.
// Estados de cada peer: ok | stale | none | missing.
export function checkTunnelStatus(link, site, text) {
  const parsed = parseTunnelStatus(text);
  if (!parsed.recognized) return { recognized: false };

  const iface = ifaceOf(link);
  const problems = [];
  const warnings = [];

  const wg = parsed.interfaces.find((i) => i.name === iface) ?? null;
  const ifaceReport = wg && {
    name: wg.name,
    publicKey: wg.publicKey,
    port: wg.port,
    keyMatches: wg.publicKey === site.publicKey,
    portMatches: wg.port === String(site.port),
  };

  if (!wg) {
    problems.push(
      `La interfaz ${iface} no existe en este router: el script de instalación no se ha ejecutado aquí.`
    );
  } else {
    if (!ifaceReport.keyMatches)
      problems.push(
        `La llave pública de ${iface} en el router (${wg.publicKey}) no es la que la app tiene para ${site.name}. Si regeneraste las llaves después de instalar, desinstala y vuelve a instalar.`
      );
    if (!ifaceReport.portMatches) {
      const msg = `El puerto de escucha del router es ${wg.port || "?"} y la app espera ${site.port}.`;
      (isReachable(site) ? problems : warnings).push(msg);
    }
  }

  const expected = peersOf(link, site);
  const peers = expected.map((p) => {
    const found = parsed.peers.find((x) => x.publicKey === p.remote.publicKey) ?? null;
    const notes = [];
    const base = { id: p.remote.id, name: p.remote.name, expected: p.endpoint, notes };

    if (!found)
      return {
        ...base,
        state: "missing",
        current: { address: "", port: "" },
        handshake: { text: "", seconds: null },
        rx: "",
        tx: "",
        notes: [
          `El router no tiene un peer con la llave pública de ${p.remote.name}. Revisa que el script de instalación se ejecutó completo en este router y que ${p.remote.name} usa las mismas llaves que la app.`,
        ],
      };

    const seconds = parseRosDuration(found.handshake);
    const state = !found.handshake
      ? "none"
      : seconds !== null && seconds > FRESH_HANDSHAKE_SECONDS
        ? "stale"
        : "ok";

    if (state === "none") {
      notes.push(
        p.endpoint
          ? `Este router intenta conectar a ${p.endpoint.host}:${p.endpoint.port} y no recibe respuesta. Revisa esa IP o dominio y el puerto, el port-forward UDP del módem y el firewall de ${p.remote.name}.`
          : `${p.remote.name} es quien inicia la conexión: este router espera a que llegue. Revisa que ${p.remote.name} esté instalado y que alcance${isReachable(site) ? ` ${site.publicHost}:${site.port}` : " a este router"}.`
      );
    } else if (state === "stale") {
      notes.push(
        `El último handshake es de hace más de ${FRESH_HANDSHAKE_SECONDS / 60} min. Si no hay tráfico ni keepalive es normal; haz un ping por el túnel y vuelve a leer.`
      );
    }

    if (p.endpoint && found.port && found.port !== String(p.endpoint.port))
      notes.push(
        `Está hablando con el puerto ${found.port}, pero el configurado es ${p.endpoint.port}.`
      );

    return {
      ...base,
      state,
      current: { address: found.address, port: found.port },
      handshake: { text: found.handshake, seconds },
      rx: found.rx,
      tx: found.tx,
    };
  });

  const known = new Set(expected.map((p) => p.remote.publicKey));
  const unknown = parsed.peers.filter((x) => !known.has(x.publicKey));
  if (unknown.length)
    warnings.push(
      `Hay ${unknown.length} peer(s) en ${iface} con llaves que no son de este enlace.`
    );

  return {
    recognized: true,
    iface: ifaceReport,
    peers,
    problems,
    warnings,
    ok: problems.length === 0 && peers.every((p) => p.state === "ok"),
  };
}
