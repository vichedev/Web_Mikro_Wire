// Paso 1: la interfaz WireGuard y la red interna del túnel. Casi todo viene
// rellenado: lo normal es continuar sin tocar nada.
import { CircleHelp, Dices } from "lucide-react";
import { Field, IconButton, TextInput, Toggle } from "../ui";
import { capacityOf, hubOf, ifaceOf, transitNetOf } from "../../lib/site";

const StepTunnel = ({ link, actions }) => {
  const capacity = capacityOf(link);
  const net = transitNetOf(link);

  return (
    <div className="space-y-8">
      <section className="space-y-5">
        <h3 className="text-sm font-bold uppercase tracking-wider text-mute">Interfaz y red</h3>

        <div className="grid gap-5 md:grid-cols-2">
          <Field label="Nombre de la interfaz" hint="Será el mismo en todos los routers.">
            <TextInput
              mono
              value={ifaceOf(link)}
              onChange={(v) => actions.setField("iface", v)}
              placeholder="wg-datacenter"
            />
          </Field>

          <Field
            label="Red del túnel"
            hint="La red privada interna del túnel. No debe existir en ningún router."
          >
            <div className="flex gap-2">
              <div className="flex-1">
                <TextInput
                  mono
                  value={link.transit}
                  onChange={(v) => actions.setField("transit", v.trim())}
                  placeholder="10.222.1.1/24"
                />
              </div>
              <IconButton onClick={actions.randomizeTransit} title="Elegir otra red libre">
                <Dices size={18} />
              </IconButton>
            </div>
          </Field>
        </div>

        {net && (
          <p className="rounded-xl border border-line bg-raised/40 px-4 py-3 text-sm text-mute">
            Red <b className="font-mono text-ink">{net}</b>: caben{" "}
            <b className="text-ink">{capacity}</b> routers. El servidor toma{" "}
            <b className="font-mono text-ink">{hubOf(link).tunnelIp}</b>. Si añades más, la red se
            agranda sola.
          </p>
        )}

        <details className="rounded-xl border border-line bg-raised/30 text-xs text-mute">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-3.5 py-2.5 font-semibold text-accent-text">
            <CircleHelp size={14} /> ¿Para qué sirve la red del túnel?
          </summary>
          <div className="space-y-2 border-t border-line px-3.5 py-3 leading-relaxed">
            <p>
              Es el <b className="text-ink">cable virtual</b> entre tus routers. Cada router recibe una IP de esta
              red en su interfaz WireGuard (por ejemplo <code className="font-mono text-ink">10.222.1.1</code> y{" "}
              <code className="font-mono text-ink">10.222.1.2</code>) y con ellas se hablan por el túnel: ping al
              otro extremo, Winbox, comprobar que funciona.
            </p>
            <p>
              <b className="text-ink">No es la LAN de ninguna oficina ni una IP pública.</b> Por eso debe ser una
              red que no exista en ningún router; la app propone una aleatoria que no choca con tus LAN. Normalmente
              no hace falta tocarla.
            </p>
            <p>
              El tamaño marca cuántos routers caben: un <code className="font-mono text-ink">/30</code> admite 2 y
              un <code className="font-mono text-ink">/24</code> admite 254. Si añades más routers, se agranda sola.
            </p>
          </div>
        </details>
      </section>

      <section className="space-y-4">
        <h3 className="text-sm font-bold uppercase tracking-wider text-mute">Opciones</h3>
        <div className="grid gap-3 md:grid-cols-2">
          <Option>
            <Toggle
              checked={!!link.usePsk}
              onChange={(v) => actions.setField("usePsk", v)}
              label="Preshared Key"
              desc="Se genera sola, una distinta por cada enlace. Capa extra de seguridad sobre el handshake."
            />
          </Option>
          <Option>
            <Toggle
              checked={!!link.keepalive}
              onChange={(v) => actions.setField("keepalive", v)}
              label="Keepalive de 25 s"
              desc="Mantiene abierta la sesión NAT. Imprescindible si algún router está detrás de NAT."
            />
          </Option>
          {link.sites.length > 2 && (
            <Option>
              <Toggle
                checked={!!link.spokeToSpoke}
                onChange={(v) => actions.setField("spokeToSpoke", v)}
                label="Comunicar los clientes entre sí"
                desc="Su tráfico pasa por el servidor. Apagado, cada cliente solo ve al servidor."
              />
            </Option>
          )}
          <Option>
            <Field label="MTU" hint="1420 sirve para casi todo. 1380 si hay PPPoE o LTE.">
              <TextInput
                mono
                value={link.mtu}
                onChange={(v) => actions.setField("mtu", v.replace(/\D/g, ""))}
                inputMode="numeric"
              />
            </Field>
          </Option>
        </div>
      </section>
    </div>
  );
};

const Option = ({ children }) => (
  <div className="rounded-xl border border-line bg-raised/30 p-4">{children}</div>
);

export default StepTunnel;
