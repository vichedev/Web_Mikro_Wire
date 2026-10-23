import { Activity, Dices, KeyRound, Route } from "lucide-react";
import { Callout, Field, IconButton, ReadOnly, SectionTitle, TextInput, Toggle } from "./ui";
import { TOPO_HUB, ifaceOf, transitNetOf } from "../lib/site";
import HelpButton from "./help/HelpButton";

const TunnelPanel = ({ link, actions }) => {
  const transit = transitNetOf(link);
  const isHub = link.topology === TOPO_HUB;

  return (
    <div className="space-y-12">
      <section>
        <SectionTitle index="A" title="Parámetros del túnel" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
          <Field
            label="Nombre de la interfaz"
            help={<HelpButton topic="iface" />}
            hint="La misma en todas las sedes. Se rellena con el nombre del enlace."
          >
            <TextInput
              mono
              value={ifaceOf(link)}
              onChange={(v) => actions.setField("iface", v)}
              placeholder="wg-s2s"
            />
          </Field>

          <Field
            label="MTU"
            help={<HelpButton topic="mtu" />}
            hint="1420 sirve para casi todo. Baja a 1380 si alguna sede usa PPPoE o LTE."
          >
            <TextInput
              mono
              value={link.mtu}
              onChange={(v) => actions.setField("mtu", v.replace(/\D/g, ""))}
              inputMode="numeric"
            />
          </Field>

          <Field
            label="Red de tránsito"
            help={<HelpButton topic="transit" />}
            hint="Red pequeña e interna que solo usan los routers para hablar entre sí por el túnel. No es la LAN de ninguna sede y no debe existir en ningún router. La primera IP es de la central."
          >
            <div className="flex gap-2">
              <div className="flex-1">
                <TextInput
                  mono
                  value={link.transit}
                  onChange={(v) => actions.setField("transit", v.trim())}
                  placeholder="10.250.0.1/24"
                />
              </div>
              <IconButton
                onClick={actions.randomizeTransit}
                title="Buscar una red libre (evita las LAN y lo leído de los routers)"
              >
                <Dices size={18} />
                <span className="ml-2 text-xs font-bold hidden sm:inline">Buscar red libre</span>
              </IconButton>
            </div>
          </Field>
          <Field label="Red detectada" plain>
            <ReadOnly>{transit || "Esperando una red válida…"}</ReadOnly>
          </Field>
        </div>
      </section>

      <section className="space-y-3">
        <SectionTitle index="B" title="Opciones" />
        <Toggle
          checked={!!link.keepalive}
          onChange={(e) => actions.setField("keepalive", e.target.checked)}
          icon={<Activity size={14} />}
          title="Keepalive cada 25 s"
          help={<HelpButton topic="keepalive" />}
          desc="La sede que inicia mantiene abierta la sesión NAT. Imprescindible si está detrás de NAT o CGNAT."
        />
        <Toggle
          checked={!!link.usePsk}
          onChange={(e) => actions.setField("usePsk", e.target.checked)}
          icon={<KeyRound size={14} />}
          title="Pre-Shared Key por enlace"
          help={<HelpButton topic="psk" />}
          desc="Capa simétrica extra sobre el handshake (resistencia post-cuántica). Una distinta por cada par de sedes."
        />
        {isHub && (
          <Toggle
            checked={!!link.spokeToSpoke}
            onChange={(e) => actions.setField("spokeToSpoke", e.target.checked)}
            icon={<Route size={14} />}
            title="Comunicar sucursales entre sí"
            help={<HelpButton topic="spokeToSpoke" />}
            desc="El tráfico entre sucursales pasa por la central. Si lo desactivas, cada sucursal solo ve la central."
          />
        )}
      </section>

      <Callout title="Qué se configura en cada router">
        <ul className="list-disc list-inside space-y-1">
          <li>Interfaz WireGuard con su IP de túnel y los peers de las otras sedes.</li>
          <li>Rutas estáticas hacia las LAN remotas por el túnel.</li>
          <li>
            Firewall: entrada UDP solo en la WAN de las sedes alcanzables y forward
            LAN ↔ LAN usando listas de direcciones.
          </li>
          <li>Excepción de NAT: el tráfico entre sedes viaja con su IP real.</li>
          <li>MSS clamp, para que HTTPS, SMB o RDP no se corten.</li>
        </ul>
      </Callout>
    </div>
  );
};

export default TunnelPanel;
