import { useEffect, useMemo } from "react";
import { usePersistentState } from "./useSessionState";
import {
  TOPO_PTP,
  addSite,
  createLink,
  makeHub,
  patchSite,
  freeTransit,
  reconcileTunnelIps,
  regenerateSiteKeys,
  removeSite,
  renameDefaults,
  validateLink,
} from "../lib/site";
import { deriveIfaceName, safeRouterName } from "../lib/names";
import { randomPort } from "../lib/wireguard";

// Claves de la versión anterior (acceso remoto con usuarios): ya no se usan.
const OBSOLETE_KEYS = ["server", "peers", "activeTab", "scriptScope", "shared", "mikrotik", "appclient"];

// Se calcula una sola vez por carga: StrictMode ejecuta los inicializadores dos
// veces y no queremos dos juegos de llaves distintos.
let initialLink = null;
const getInitial = () => (initialLink ??= createLink());

// Estado del enlace sitio a sitio, persistido en el navegador.
export function useSiteLink() {
  const [link, setLink] = usePersistentState("s2s-link", getInitial);

  useEffect(() => {
    try {
      OBSOLETE_KEYS.forEach((k) => localStorage.removeItem(`wgsession:${k}`));
    } catch {
      // ignorar
    }
  }, []);

  const report = useMemo(() => validateLink(link), [link]);

  // El nombre del enlace nombra la interfaz en todas las sedes.
  const setName = (value) =>
    setLink({ ...link, name: value, iface: deriveIfaceName(value) });

  const setField = (field, value) => {
    let next = { ...link, [field]: value };
    if (field === "iface") next.iface = safeRouterName(value);
    if (field === "transit") next = reconcileTunnelIps(next);
    setLink(next);
  };

  const randomizeTransit = () => setField("transit", freeTransit(link));

  // Punto a punto = exactamente 2 sedes. Al pasar de estrella a punto a punto
  // se quedan la central y la primera sucursal.
  const setTopology = (topology) => {
    if (topology === link.topology) return;
    let next = { ...link, topology };
    if (topology === TOPO_PTP && next.sites.length > 2)
      next = reconcileTunnelIps({ ...next, sites: next.sites.slice(0, 2) });
    setLink(renameDefaults(next, topology));
  };

  const updateSite = (id, patch) => setLink(patchSite(link, id, patch));

  const randomizeSitePort = (id) => {
    const avoid = link.sites.filter((s) => s.id !== id).map((s) => s.port);
    updateSite(id, { port: randomPort(avoid) });
  };

  return {
    link,
    report,
    setName,
    setField,
    randomizeTransit,
    setTopology,
    updateSite,
    randomizeSitePort,
    addSite: () => setLink(addSite(link)),
    removeSite: (id) => setLink(removeSite(link, id)),
    makeHub: (id) => setLink(makeHub(link, id)),
    regenerateKeys: (id) => setLink(regenerateSiteKeys(link, id)),
  };
}
