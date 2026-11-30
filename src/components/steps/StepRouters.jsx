// Paso 2: los routers. El primero es el servidor (el que recibe las
// conexiones); los demás son clientes que dependen de él. Se pueden añadir los
// que hagan falta.
import { CircleHelp, Crown, Dices, Plus, Router, Trash2 } from "lucide-react";
import {
  Button,
  ConfirmButton,
  Disclosure,
  DraftInput,
  Field,
  IconButton,
  Pill,
  Select,
  TextInput,
  Toggle,
} from "../ui";
import NetTagInput from "../NetTagInput";
import PeerAllowed from "../PeerAllowed";
import {
  isHubSite,
  isReachable,
  lanChipIssue,
  siteFieldIssues,
  suggestLan,
  tunnelCidrOf,
} from "../../lib/site";
import { ROLE_LABEL, ROLE_SERVER, connectionRole } from "../../lib/tunnel";

const StepRouters = ({ link, actions, selectedId, onSelect }) => {
  // Desde los chips bloqueados se salta a la ficha del router dueño de esa IP.
  const jump = (id) => {
    onSelect(id);
    document.getElementById(`router-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
  <div className="space-y-5">
    <div className="flex flex-wrap items-center gap-3">
      <p className="text-sm text-mute">
        <b className="text-ink">{link.sites.length} routers</b> · el mapa del enlace está en la burbuja
        de la esquina.
      </p>
      <span className="ml-auto">
        <Button variant="primary" icon={<Plus size={14} />} onClick={actions.addSite}>
          Añadir router
        </Button>
      </span>
    </div>

    <div className="space-y-4">
      {link.sites.map((site, i) => (
        <RouterCard
          key={site.id}
          n={i + 1}
          link={link}
          site={site}
          actions={actions}
          selected={site.id === selectedId}
          onSelect={() => onSelect(site.id)}
          onJump={jump}
        />
      ))}
      <button
        type="button"
        onClick={actions.addSite}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line py-4 text-sm font-semibold text-mute transition hover:border-accent hover:text-accent-text"
      >
        <Plus size={16} /> Añadir otro router que dependa de {link.sites[0].name}
      </button>
    </div>
  </div>
  );
};

const RouterCard = ({ n, link, site, actions, selected, onSelect, onJump }) => {
  const issues = siteFieldIssues(link, site);
  const role = connectionRole(link, site);
  const reachable = isReachable(site);
  const isHub = isHubSite(link, site);
  const canRemove = link.sites.length > 2;
  const set = (field) => (value) => actions.updateSite(site.id, { [field]: value });

  return (
    <article
      id={`router-${site.id}`}
      onFocusCapture={onSelect}
      className={`scroll-mt-6 rounded-2xl border bg-raised/20 transition ${
        selected ? "border-accent/60" : "border-line"
      }`}
    >
      <header className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#07090d] text-[#8ab4ff]">
          <Router size={17} />
        </span>
        <div className="min-w-0">
          <p className="flex items-center gap-2">
            <span className="font-mono text-xs text-mute">Router {n}</span>
            <Pill tone={role === ROLE_SERVER ? "accent" : "accent2"}>{ROLE_LABEL[role]}</Pill>
          </p>
          <p className="truncate font-bold text-ink">{site.name || "Sin nombre"}</p>
        </div>
        <p className="ml-auto font-mono text-xs text-mute">
          {site.tunnelIp ? tunnelCidrOf(link, site) : "sin IP de túnel"}
        </p>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {!isHub && (
            <Button icon={<Crown size={13} />} onClick={() => actions.makeHub(site.id)}>
              Hacer servidor
            </Button>
          )}
          <ConfirmButton
            icon={<Trash2 size={13} />}
            disabled={!canRemove}
            title={canRemove ? undefined : "Un enlace necesita al menos 2 routers"}
            confirmText={isHub ? "Otro router pasará a ser el servidor." : "Se elimina del enlace."}
            onConfirm={() => actions.removeSite(site.id)}
          >
            Eliminar
          </ConfirmButton>
        </div>
      </header>

      <div className="space-y-5 px-5 py-5">
        <p className="text-xs text-mute">
          {role === ROLE_SERVER
            ? "Recibe las conexiones: los demás routers apuntan a su IP pública."
            : reachable
              ? "Apunta al servidor y también puede recibir conexiones."
              : "Inicia la conexión hacia el servidor; puede estar detrás de NAT."}
        </p>

        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Nombre del router" error={issues.name}>
            <DraftInput
              value={site.name}
              onChange={set("name")}
              invalid={!!issues.name}
              placeholder="Oficina"
            />
          </Field>
          <Field
            label="IP pública o dominio"
            error={issues.publicHost}
            hint={reachable ? "Los demás se conectan aquí." : "Vacío = detrás de NAT."}
          >
            <TextInput
              mono
              value={site.publicHost}
              onChange={(v) => set("publicHost")(v.trim())}
              invalid={!!issues.publicHost}
              placeholder="200.1.2.3 o xxxx.sn.mynetname.net"
            />
          </Field>
          <Field
            label="Puerto de escucha (UDP)"
            error={issues.port}
            hint={reachable ? "Con módem delante, haz port-forward." : "Este router solo inicia."}
          >
            <div className="flex gap-2">
              <div className="flex-1">
                <TextInput
                  mono
                  value={site.port}
                  onChange={(v) => set("port")(v.replace(/\D/g, ""))}
                  invalid={!!issues.port}
                  inputMode="numeric"
                />
              </div>
              <IconButton onClick={() => actions.randomizeSitePort(site.id)} title="Puerto aleatorio">
                <Dices size={18} />
              </IconButton>
            </div>
          </Field>
        </div>

        <section className="space-y-4 rounded-xl border border-line bg-raised/20 p-4">
          <div>
            <p className="text-sm font-semibold text-ink">IP permitidas de este router</p>
            <p className="mt-0.5 text-xs text-mute">
              Las redes de tus equipos que quieres permitir por el túnel (su LAN). Agrega o quita las que
              necesites: el otro lado las recibe solo.
            </p>
          </div>

          <NetTagInput
            value={site.lans}
            onChange={set("lans")}
            invalid={!!issues.lans}
            placeholder="Ej: 192.168.88.0/24"
            issueFor={(net) => lanChipIssue(link, site, net)}
            onSuggest={() => suggestLan(link)}
          />
          {issues.lans && <p className="text-xs text-bad">{issues.lans}</p>}

          <PeerAllowed link={link} site={site} onJump={onJump} />

          <details className="rounded-xl border border-line bg-raised/30 text-xs text-mute">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-3.5 py-2.5 font-semibold text-accent-text">
              <CircleHelp size={14} /> ¿Qué IP pongo?
            </summary>
            <div className="space-y-2 border-t border-line px-3.5 py-3 leading-relaxed">
              <p>
                Las de la red que hay <b className="text-ink">detrás de este router</b> (la de su bridge, no la de la
                WAN). En Winbox: <b className="text-ink">IP → Addresses</b>. Si el bridge es{" "}
                <code className="font-mono text-ink">192.168.88.1/24</code>, agrega{" "}
                <code className="font-mono text-ink">192.168.88.0/24</code> (también vale pegar la IP con su máscara).
              </p>
              <p>
                La <b className="text-ink">red del túnel</b> ya está en el Allowed Address, no hace falta agregarla. Y
                lo que agregas aquí aparece solo en el Allowed Address del otro router. Cada router necesita IP
                permitidas <b className="text-ink">distintas</b>.
              </p>
            </div>
          </details>
        </section>

        <Disclosure title="Firewall y más opciones">
          {reachable && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Entrada WAN">
                <Select
                  value={site.wanType}
                  onChange={(v) =>
                    actions.updateSite(site.id, { wanType: v, wan: v === "list" ? "WAN" : "ether1" })
                  }
                  options={[
                    { label: "Lista de interfaces", value: "list" },
                    { label: "Interfaz", value: "interface" },
                  ]}
                />
              </Field>
              <Field
                label={site.wanType === "list" ? "Nombre de la lista" : "Interfaz WAN"}
                error={issues.wan}
              >
                <TextInput
                  mono
                  value={site.wan}
                  onChange={(v) => set("wan")(v.trim())}
                  invalid={!!issues.wan}
                  placeholder={site.wanType === "list" ? "WAN" : "ether1"}
                />
              </Field>
            </div>
          )}
          <Toggle
            checked={!!site.allowMgmt}
            onChange={set("allowMgmt")}
            label="Administrar este router desde los otros"
            desc="Winbox, SSH, WebFig… por el túnel. Apagado, solo ping."
          />
        </Disclosure>
      </div>
    </article>
  );
};

export default StepRouters;
