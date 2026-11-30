import { useEffect, useMemo } from "react";
import { usePersistentState } from "./useSessionState";
import {
  addSite,
  createLink,
  freeTransit,
  makeHub,
  patchSite,
  reconcileTunnelIps,
  regeneratePsk,
  regenerateSiteKeys,
  removeSite,
  validateLink,
} from "../lib/site";
import { safeRouterName } from "../lib/names";
import { randomPort } from "../lib/wireguard";

// Claves de versiones anteriores de la app: ya no se usan.
const OBSOLETE_KEYS = [
  "s2s-link",
  "s2sTab",
  "s2sScriptSite",
  "s2sScriptView",
  "view",
  "server",
  "peers",
  "activeTab",
  "scriptScope",
  "shared",
  "mikrotik",
  "appclient",
];

// Se calcula una sola vez por carga: StrictMode ejecuta los inicializadores dos
// veces y no queremos dos juegos de llaves distintos.
let initialLink = null;
const getInitial = () => (initialLink ??= createLink());

// Estado del enlace, persistido en el navegador.
export function useSiteLink() {
  const [link, setLink] = usePersistentState("link-v2", getInitial);

  useEffect(() => {
    try {
      OBSOLETE_KEYS.forEach((k) => localStorage.removeItem(`wgsession:${k}`));
    } catch {
      // ignorar
    }
  }, []);

  const report = useMemo(() => validateLink(link), [link]);

  const setField = (field, value) => {
    let next = { ...link, [field]: value };
    if (field === "iface") next.iface = safeRouterName(value);
    if (field === "transit") next = reconcileTunnelIps(next);
    setLink(next);
  };

  const updateSite = (id, patch) => setLink(patchSite(link, id, patch));

  const randomizeSitePort = (id) => {
    const avoid = link.sites.filter((s) => s.id !== id).map((s) => s.port);
    updateSite(id, { port: randomPort(avoid) });
  };

  return {
    link,
    report,
    setField,
    randomizeTransit: () => setField("transit", freeTransit(link)),
    updateSite,
    randomizeSitePort,
    addSite: () => setLink(addSite(link)),
    removeSite: (id) => setLink(removeSite(link, id)),
    makeHub: (id) => setLink(makeHub(link, id)),
    regenerateKeys: (id) => setLink(regenerateSiteKeys(link, id)),
    regeneratePsk: (id) => setLink(regeneratePsk(link, id)),
  };
}
