// "Leer este router": el usuario ejecuta un comando de solo lectura en el
// MikroTik, pega la salida y la app detecta redes existentes, sugiere la LAN y
// avisa de choques con lo que ya está en producción.
import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Plus,
  ScanSearch,
  Trash2,
} from "lucide-react";
import { CodeBlock, SmallButton, TextArea } from "./ui";
import HelpButton from "./help/HelpButton";
import { SCAN_COMMAND, hasScan, isVpnIface, lanCandidates, parseScan } from "../lib/scan";
import { ifaceOf, lansOf, scanIssues } from "../lib/site";
import { cidrsOverlap } from "../lib/network";

// Nombres típicos de interfaces de salida a Internet.
const LOOKS_WAN = /^(ether1|pppoe|lte|sfp|wan|wlan-?wan)/i;

const RouterScan = ({ link, site, actions }) => {
  const scanned = hasScan(site);
  const [open, setOpen] = useState(!scanned);
  const scan = parseScan(site.scan);
  const iface = ifaceOf(link);
  const { errors, warnings } = scanIssues(link, site);
  const lans = lansOf(site);
  const candidates = lanCandidates(scan, iface);

  const set = (patch) => actions.updateSite(site.id, patch);
  const addLan = (net) => set({ lans: [...lans, net].join(", ") });

  const status = !scanned ? (
    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
      Sin leer · recomendado si el router ya está en producción
    </span>
  ) : errors.length ? (
    <span className="flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
      <AlertTriangle size={13} /> {errors.length} choque{errors.length > 1 ? "s" : ""} con
      lo que ya hay
    </span>
  ) : (
    <span className="flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
      <CheckCircle2 size={13} /> Leído{scan.identity ? ` (${scan.identity})` : ""}: sin choques
    </span>
  );

  return (
    <div className="md:col-span-2 rounded-2xl border border-dashed border-cyan-500/40 bg-cyan-500/3">
      <div className="flex items-center gap-2 pr-3">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="flex-1 flex items-center gap-3 px-4 py-3 text-left flex-wrap"
        >
          <ScanSearch size={18} className="text-cyan-600 dark:text-cyan-400 shrink-0" />
          <span className="font-bold text-slate-800 dark:text-slate-100">
            Leer este router
          </span>
          {status}
          <ChevronDown
            size={16}
            className={`ml-auto text-slate-400 transition-transform ${open ? "rotate-180" : ""}`}
          />
        </button>
        <HelpButton topic="scan" />
      </div>

      {open && (
        <div className="px-4 pb-5 space-y-5">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Así la app sabe qué redes, interfaces y puertos ya existen en{" "}
            <strong>{site.name}</strong> y evita chocar con ellos.
          </p>

          <Step n="1" title="Copia este comando y pégalo en el MikroTik">
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
              Winbox → <em>New Terminal</em> (o SSH). <strong>Solo lee</strong>:
              lista el nombre del router, sus interfaces, IPs, rutas y WireGuard.
              No cambia nada.
            </p>
            <CodeBlock code={SCAN_COMMAND} label="lectura · solo lectura" />
          </Step>

          <Step n="2" title="Pega aquí lo que respondió el router">
            <TextArea
              value={site.scan}
              onChange={(v) => set({ scan: v })}
              rows={5}
              placeholder={"ident Oficina-Quito\nif ether1\nif bridge\naddr 192.168.88.1/24 bridge\nroute 10.8.0.0/24 wg-otra\n…"}
            />
          </Step>

          {scanned && (
            <div className="space-y-4">
              {scan.identity && site.name !== scan.identity && (
                <p className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2 flex-wrap">
                  El router se llama <strong>{scan.identity}</strong>.
                  <SmallButton onClick={() => set({ name: scan.identity })}>
                    Usar como nombre de la sede
                  </SmallButton>
                </p>
              )}

              {scan.addresses.length > 0 && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.15em] text-slate-400 mb-2">
                    IPs que tiene este router
                  </p>
                  <ul className="divide-y divide-slate-100 dark:divide-white/5 rounded-xl ring-1 ring-slate-200 dark:ring-white/10 overflow-hidden">
                    {scan.addresses.map((a) => {
                      const isLan = lans.some((l) => cidrsOverlap(l, a.network));
                      const candidate = candidates.some((c) => c.network === a.network);
                      const wanish =
                        LOOKS_WAN.test(a.iface) || a.iface === (site.wan || "").trim();
                      return (
                        <li
                          key={`${a.address}-${a.iface}`}
                          className="flex items-center gap-3 px-3 py-2 text-xs bg-white dark:bg-slate-950/40 flex-wrap"
                        >
                          <code className="font-mono text-slate-800 dark:text-slate-100 w-36">
                            {a.address}
                          </code>
                          <span className="text-slate-500 dark:text-slate-400">
                            en <strong>{a.iface}</strong> → red{" "}
                            <code className="font-mono">{a.network}</code>
                          </span>
                          <span className="ml-auto">
                            {a.iface === iface ? (
                              <Tag tone="cyan">este enlace</Tag>
                            ) : isLan ? (
                              <Tag tone="emerald">LAN de la sede</Tag>
                            ) : isVpnIface(scan, a.iface) ? (
                              <Tag>otra VPN</Tag>
                            ) : wanish ? (
                              <Tag>parece la WAN</Tag>
                            ) : candidate ? (
                              <SmallButton icon={<Plus size={12} />} onClick={() => addLan(a.network)}>
                                Usar como LAN
                              </SmallButton>
                            ) : (
                              <Tag>no es LAN privada</Tag>
                            )}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {!scan.addresses.length && !scan.routes.length && (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  No se reconoce la salida. Pega todo lo que mostró el router tras
                  ejecutar el comando.
                </p>
              )}

              {(errors.length > 0 || warnings.length > 0) && (
                <ul className="space-y-1.5 text-xs">
                  {errors.map((e) => (
                    <li key={e} className="flex gap-1.5 text-rose-600 dark:text-rose-400">
                      <AlertTriangle size={13} className="mt-0.5 shrink-0" /> {e}
                    </li>
                  ))}
                  {warnings.map((w) => (
                    <li key={w} className="flex gap-1.5 text-amber-600 dark:text-amber-400">
                      <AlertTriangle size={13} className="mt-0.5 shrink-0" /> {w}
                    </li>
                  ))}
                </ul>
              )}

              <SmallButton icon={<Trash2 size={12} />} onClick={() => set({ scan: "" })}>
                Borrar lectura
              </SmallButton>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const Step = ({ n, title, children }) => (
  <div className="flex gap-3">
    <span className="font-mono text-sm font-bold text-cyan-600 dark:text-cyan-400 pt-0.5">
      0{n}
    </span>
    <div className="flex-1 min-w-0">
      <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-2">{title}</p>
      {children}
    </div>
  </div>
);

const TAG_TONES = {
  slate: "bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400",
  emerald: "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  cyan: "bg-cyan-100 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300",
};

const Tag = ({ tone = "slate", children }) => (
  <span className={`px-2 py-0.5 rounded-md font-semibold ${TAG_TONES[tone]}`}>{children}</span>
);

export default RouterScan;
