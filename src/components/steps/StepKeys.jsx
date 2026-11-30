// Paso 3: revisión y claves. Las llaves públicas y la Preshared Key de cada
// enlace se generan solas; aquí se ven y se pueden regenerar antes de sacar los
// scripts.
import { KeyRound, RefreshCw, ShieldCheck, ShieldOff } from "lucide-react";
import { Button, Callout, ConfirmButton, CopyField, IssueList, Pill, SecretField } from "../ui";
import TopologyExport from "../TopologyExport";
import { isValidWgKey } from "../../lib/wireguard";
import { lansOf, pairsOf, peersOf, tunnelCidrOf } from "../../lib/site";
import { ROLE_LABEL, ROLE_SERVER, connectionRole } from "../../lib/tunnel";

const StepKeys = ({ link, actions, report, theme }) => {
  const pairs = pairsOf(link);

  return (
    <div className="space-y-9">
      <Section
        title="Topología"
        desc="Así queda el enlace. Descárgala como imagen para documentarlo: guarda la topología tal como está ahora."
      >
        <TopologyExport link={link} theme={theme} />
      </Section>

      <Section title="Resumen del enlace" desc="Esto es lo que se va a configurar en cada router.">
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[34rem] text-left text-sm">
            <thead className="bg-raised/50 text-[11px] uppercase tracking-wider text-mute">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Router</th>
                <th className="px-4 py-2.5 font-semibold">IP del túnel</th>
                <th className="px-4 py-2.5 font-semibold">Escucha</th>
                <th className="px-4 py-2.5 font-semibold">IP permitidas</th>
                <th className="px-4 py-2.5 font-semibold">Conexión</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {link.sites.map((site) => {
                const role = connectionRole(link, site);
                return (
                  <tr key={site.id} className="align-top">
                    <td className="px-4 py-3">
                      <span className="block font-bold text-ink">{site.name}</span>
                      <Pill tone={role === ROLE_SERVER ? "accent" : "accent2"}>{ROLE_LABEL[role]}</Pill>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink">{tunnelCidrOf(link, site)}</td>
                    <td className="px-4 py-3 font-mono text-xs text-ink">
                      {site.publicHost ? `${site.publicHost}:${site.port}` : <span className="text-mute">NAT</span>}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink">
                      {lansOf(site).join(", ") || <span className="text-mute">—</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-mute">
                      {peersOf(link, site).map((p) => (
                        <span key={p.remote.id} className="block">
                          {p.endpoint ? "→ apunta a " : "← espera a "}
                          <b className="text-ink">{p.remote.name}</b>
                        </span>
                      ))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>

      <Section
        title="Claves públicas"
        desc="Se generan solas, en este navegador. La llave privada nunca sale de aquí: solo va en el script de su router."
      >
        <ul className="space-y-3">
          {link.sites.map((site) => (
            <li key={site.id} className="rounded-xl border border-line bg-raised/30 p-4">
              <div className="mb-2.5 flex flex-wrap items-center gap-2">
                <KeyRound size={14} className="text-mute" />
                <span className="font-bold text-ink">{site.name}</span>
                <span className="text-xs text-mute">· Public Key de su interfaz</span>
                <span className="ml-auto">
                  <ConfirmButton
                    quiet
                    icon={<RefreshCw size={13} />}
                    onConfirm={() => actions.regenerateKeys(site.id)}
                    confirmText="Se cortará el enlace hasta reinstalar."
                  >
                    Regenerar
                  </ConfirmButton>
                </span>
              </div>
              <CopyField value={site.publicKey} />
            </li>
          ))}
        </ul>
      </Section>

      <Section
        title="Preshared Key"
        desc="Una clave aleatoria por cada enlace, generada automáticamente. Es la misma en el script de los dos routers del enlace."
      >
        {!link.usePsk ? (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-raised/30 p-4">
            <ShieldOff size={18} className="text-mute" />
            <p className="min-w-0 flex-1 text-sm text-mute">
              La Preshared Key está desactivada: los enlaces no llevarán esa capa extra.
            </p>
            <Button variant="primary" onClick={() => actions.setField("usePsk", true)}>
              Activar
            </Button>
          </div>
        ) : (
          <ul className="space-y-3">
            {pairs.map(({ id, server, client, psk }) => (
              <li key={id} className="rounded-xl border border-line bg-raised/30 p-4">
                <div className="mb-2.5 flex flex-wrap items-center gap-2">
                  <ShieldCheck size={15} className={isValidWgKey(psk) ? "text-ok" : "text-bad"} />
                  <span className="font-bold text-ink">
                    {server.name} <span className="text-mute">⇄</span> {client.name}
                  </span>
                  {isValidWgKey(psk) ? (
                    <Pill tone="ok">Válida · 32 bytes</Pill>
                  ) : (
                    <Pill tone="bad">No válida</Pill>
                  )}
                  <span className="ml-auto">
                    <ConfirmButton
                      quiet
                      icon={<RefreshCw size={13} />}
                      onConfirm={() => actions.regeneratePsk(id)}
                      confirmText="Hay que reinstalar los dos routers."
                    >
                      Regenerar
                    </ConfirmButton>
                  </span>
                </div>
                <SecretField value={psk} />
              </li>
            ))}
          </ul>
        )}
      </Section>

      {report.keyErrors.length > 0 && (
        <Callout tone="bad" title="Hay que corregir esto">
          <IssueList items={report.keyErrors} />
        </Callout>
      )}
      {report.warnings.length > 0 && (
        <Callout tone="warn" title={`${report.warnings.length} aviso${report.warnings.length > 1 ? "s" : ""}`}>
          <IssueList items={report.warnings} />
        </Callout>
      )}
    </div>
  );
};

const Section = ({ title, desc, children }) => (
  <section className="space-y-3">
    <div>
      <h3 className="text-sm font-bold uppercase tracking-wider text-mute">{title}</h3>
      {desc && <p className="mt-1 text-sm text-mute">{desc}</p>}
    </div>
    {children}
  </section>
);

export default StepKeys;
