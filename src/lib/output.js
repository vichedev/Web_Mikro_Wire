// Scripts RouterOS v7 para cada sede del enlace.
//
// Formato "paste-safe": un comando completo por línea, con ruta absoluta, sin
// continuaciones "\" ni dependencia del contexto. Sirve igual pegado en la
// terminal que importado como .rsc (/import file-name=...).
//
// Todo lo que se crea lleva un comentario "s2s:<interfaz> ...": así el script
// de desinstalación borra exactamente lo nuestro y nada más.
//
// Seguridad en routers en producción: el script de instalación va envuelto en
// un único bloque { ... } que primero COMPRUEBA el router (nombre de interfaz,
// puerto, redes que chocan con rutas existentes, WAN) y, si algo choca, no
// ejecuta ningún cambio. Al ser un solo bloque, esto vale igual pegado en la
// terminal que con /import (pegando líneas sueltas, un error solo pararía su
// propia línea).
import {
  ifaceOf,
  lansOf,
  peersOf,
  relaysSpokes,
  remoteLansOf,
  roleOf,
  transitNetOf,
  tunnelCidrOf,
} from "./site";

const tagOf = (iface) => `s2s:${iface}`;
const comment = (iface, desc) => `comment="${tagOf(iface)} ${desc}"`;
const listsOf = (iface) => ({
  local: `s2s-${iface}-local`,
  remote: `s2s-${iface}-remote`,
});

// Regla arriba del todo para que gane a los "drop" de la configuración por
// defecto. place-before=0 falla si la tabla está vacía; en ese caso se añade
// sin más (con la tabla vacía el orden no importa).
const atTop = (path, args) =>
  `:do {${path}/add ${args} place-before=0} on-error={${path}/add ${args}}`;

const wanMatch = (site) =>
  site.wanType === "interface"
    ? `in-interface="${site.wan.trim()}"`
    : `in-interface-list="${site.wan.trim()}"`;

// Mensajes del router sin tildes: la terminal de RouterOS no siempre las
// muestra bien. `msg` puede ser texto fijo o una expresión entre paréntesis.
const conflict = (msg) =>
  `:put ${msg.startsWith("(") ? msg : `"CONFLICTO: ${msg}"`}; :set problems ($problems + 1)`;

// Comprobaciones previas: solo leen. Cuentan los problemas en $problems.
function buildChecks(link, site) {
  const iface = ifaceOf(link);
  const lines = [
    `:local problems 0`,
    `:if ([:len [/interface/find where name="${iface}"]] > 0) do={${conflict(`ya existe una interfaz llamada ${iface}`)}}`,
    `:if ([:len [/interface/wireguard/find where listen-port=${site.port}]] > 0) do={${conflict(`el puerto UDP ${site.port} ya lo usa otra WireGuard`)}}`,
  ];
  if ((site.publicHost || "").trim()) {
    const wan = site.wan.trim();
    lines.push(
      site.wanType === "interface"
        ? `:if ([:len [/interface/find where name="${wan}"]] = 0) do={${conflict(`no existe la interfaz WAN ${wan}`)}}`
        : `:if ([:len [/interface/list/find where name="${wan}"]] = 0) do={${conflict(`no existe la lista de interfaces ${wan}`)}}`
    );
  }
  // Ninguna red nueva puede solaparse con rutas existentes (las IPs del router
  // también tienen su ruta "connected"). Se ignora solo la ruta por defecto.
  const nets = [
    [transitNetOf(link), "la red de transito"],
    ...remoteLansOf(link, site).map((lan) => [lan, "la LAN remota"]),
  ];
  nets.forEach(([net, label]) =>
    lines.push(
      `:foreach r in=[/ip/route/find where dst-address!=0.0.0.0/0] do={:local d [/ip/route/get $r dst-address]; :if (($d in ${net}) or (${net} in $d)) do={${conflict(`("CONFLICTO: ${label} ${net} choca con la ruta existente " . $d)`)}}}`
    )
  );
  lansOf(site).forEach((lan) =>
    lines.push(
      `:if ([:len [/ip/route/find where dst-address in ${lan}]] = 0) do={:put "AVISO: la LAN ${lan} no aparece en este router, revisa la LAN de la sede"}`
    )
  );
  return lines;
}

// Solo comprueba: no cambia nada. Para ejecutar antes de instalar.
export function buildCheckScript(link, site) {
  return [
    `# Comprobacion previa de ${site.name}: SOLO LEE, no cambia nada en el router`,
    `{`,
    ...buildChecks(link, site),
    `:if ($problems > 0) do={:put ("Hay " . $problems . " conflicto(s). Corrigelos en la app antes de instalar.")} else={:put "OK: sin conflictos, puedes instalar."}`,
    `}`,
  ].join("\n");
}

export function buildInstallScript(link, site) {
  const iface = ifaceOf(link);
  const peers = peersOf(link, site);
  const local = lansOf(site);
  // La red de tránsito cuenta como remota: así el tráfico que origina el
  // router de la otra sede (con su IP de túnel) también pasa el firewall.
  const remote = [transitNetOf(link), ...remoteLansOf(link, site)];
  const lists = listsOf(iface);
  const q = `"${iface}"`;

  const lines = [
    `# ${tagOf(iface)} | ${site.name} (${roleOf(link, site)}) | WireGuard sitio a sitio, RouterOS v7`,
    `# 1. Interfaz WireGuard y su IP en el tunel`,
    `/interface/wireguard/add name=${q} listen-port=${site.port} mtu=${link.mtu} private-key="${site.privateKey}" ${comment(iface, site.name)}`,
    `/ip/address/add address=${tunnelCidrOf(link, site)} interface=${q} ${comment(iface, "tunel")}`,
    `# 2. Peers (allowed-address = IP de tunel + LAN de la otra sede)`,
  ];

  peers.forEach((p) => {
    const psk = p.psk ? ` preshared-key="${p.psk}"` : "";
    const endpoint = p.endpoint
      ? ` endpoint-address=${p.endpoint.host} endpoint-port=${p.endpoint.port}`
      : "";
    const keepalive = p.keepalive ? " persistent-keepalive=25s" : "";
    lines.push(
      `/interface/wireguard/peers/add interface=${q} public-key="${p.remote.publicKey}"${psk} allowed-address=${p.allowed.join(",")}${endpoint}${keepalive} ${comment(iface, `peer ${p.remote.name}`)}`
    );
  });

  const routes = peers.flatMap((p) =>
    p.routes.map(
      (lan) =>
        `/ip/route/add dst-address=${lan} gateway=${q} ${comment(iface, `LAN ${p.remote.name}`)}`
    )
  );
  if (routes.length) {
    lines.push(`# 3. Rutas a las LAN remotas`, ...routes);
  }

  lines.push(
    `# 4. Listas de direcciones del enlace`,
    ...local.map(
      (lan) =>
        `/ip/firewall/address-list/add list=${lists.local} address=${lan} ${comment(iface, "LAN local")}`
    ),
    ...remote.map(
      (lan) =>
        `/ip/firewall/address-list/add list=${lists.remote} address=${lan} ${comment(iface, "LAN remota")}`
    ),
    `# 5. Firewall`
  );

  const filter = "/ip/firewall/filter";
  if ((site.publicHost || "").trim()) {
    lines.push(
      atTop(
        filter,
        `chain=input protocol=udp dst-port=${site.port} ${wanMatch(site)} action=accept ${comment(iface, "WireGuard entrante")}`
      )
    );
  }
  lines.push(
    atTop(
      filter,
      `chain=input in-interface=${q} protocol=icmp action=accept ${comment(iface, "ping por el tunel")}`
    )
  );
  if (site.allowMgmt) {
    lines.push(
      atTop(
        filter,
        `chain=input in-interface=${q} src-address-list=${lists.remote} action=accept ${comment(iface, "administrar desde otras sedes")}`
      )
    );
  }
  if (local.length) {
    lines.push(
      atTop(
        filter,
        `chain=forward in-interface=${q} src-address-list=${lists.remote} dst-address-list=${lists.local} action=accept ${comment(iface, "remoto a local")}`
      ),
      atTop(
        filter,
        `chain=forward out-interface=${q} src-address-list=${lists.local} dst-address-list=${lists.remote} action=accept ${comment(iface, "local a remoto")}`
      )
    );
  }
  if (relaysSpokes(link) && site.id === link.sites[0].id) {
    lines.push(
      atTop(
        filter,
        `chain=forward in-interface=${q} out-interface=${q} action=accept ${comment(iface, "entre sucursales")}`
      )
    );
  }

  lines.push(
    `# 6. Sin NAT hacia el tunel (las LAN se ven con su IP real)`,
    atTop(
      "/ip/firewall/nat",
      `chain=srcnat out-interface=${q} action=accept ${comment(iface, "sin NAT")}`
    ),
    `# 7. MSS clamp: evita cortes con paquetes grandes (HTTPS, SMB, RDP)`,
    `/ip/firewall/mangle/add chain=forward out-interface=${q} protocol=tcp tcp-flags=syn action=change-mss new-mss=clamp-to-pmtu passthrough=yes ${comment(iface, "MSS salida")}`,
    `/ip/firewall/mangle/add chain=forward in-interface=${q} protocol=tcp tcp-flags=syn action=change-mss new-mss=clamp-to-pmtu passthrough=yes ${comment(iface, "MSS entrada")}`
  );

  const [header, ...body] = lines;
  return [
    header,
    `# Primero comprueba el router. Si algo choca, NO cambia nada.`,
    `{`,
    ...buildChecks(link, site),
    `:if ($problems > 0) do={:put "ABORTADO: no se ha cambiado nada en este router."} else={`,
    ...body,
    `:put "LISTO: enlace ${iface} configurado en ${site.name}."`,
    `}`,
    `}`,
  ].join("\n");
}

// Borra todo lo que creó el script de instalación (y nada más).
export function buildUninstallScript(link) {
  const iface = ifaceOf(link);
  const match = `[find where comment~"^${tagOf(iface)} "]`;
  return [
    `# Elimina el enlace ${iface} de este router`,
    `/ip/firewall/filter/remove ${match}`,
    `/ip/firewall/nat/remove ${match}`,
    `/ip/firewall/mangle/remove ${match}`,
    `/ip/firewall/address-list/remove ${match}`,
    `/ip/route/remove ${match}`,
    `/ip/address/remove ${match}`,
    `/interface/wireguard/peers/remove [find where interface="${iface}"]`,
    `/interface/wireguard/remove [find where name="${iface}"]`,
  ].join("\n");
}

// Comandos para comprobar que el enlace levantó.
export function buildVerifyScript(link, site) {
  const iface = ifaceOf(link);
  const peers = peersOf(link, site);
  return [
    `# Handshake: "last-handshake" debe ser de hace menos de 2 minutos`,
    `/interface/wireguard/peers/print detail where interface="${iface}"`,
    `# Ping a la IP de tunel de cada sede remota`,
    ...peers.map((p) => `/ping ${p.remote.tunnelIp} count=4`),
    `# Rutas instaladas (deben estar activas, flag A)`,
    `/ip/route/print where comment~"^${tagOf(iface)} "`,
  ].join("\n");
}

export const rscFileName = (link, site) => `${ifaceOf(link)}-${site.name}.rsc`;

export function downloadText(fileName, text) {
  const blob = new Blob([text + "\n"], { type: "text/plain" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(a.href);
}
