// Debian 13 ↔ MikroTik v7, punto a punto. Uno de los dos es el receptor
// público (escucha); el otro inicia la conexión.
import { useState } from "react";
import { Field, Select, TextArea, TextInput, Toggle } from "../ui";
import {
  Card,
  DownloadButton,
  Grid2,
  InstalledSwitch,
  KeyField,
  KeysButton,
  ModeHeader,
  Notice,
  PortField,
  PskButton,
  ScriptOutput,
  ShowKeysButton,
  Status,
} from "./kit";
import { attempt, buildMix, newKeys, newPsk, randomHighPort } from "../../lib/generators";

const initial = () => ({
  server: "debian",
  name: "wg-site",
  endpoint: "203.0.113.1",
  port: randomHighPort(),
  psk: newPsk(),
  installed: false,
  forward: true,
  d: { ip: "10.202.0.1/30", nets: "192.168.66.0/24", ...newKeys() },
  m: { ip: "10.202.0.2/30", nets: "172.16.0.0/29", ...newKeys() },
});

const DebianMikrotik = () => {
  const [s, setS] = useState(initial);
  const [show, setShow] = useState(false);
  const set = (field) => (value) => setS((prev) => ({ ...prev, [field]: value }));
  const setSide = (side, field) => (value) =>
    setS((prev) => ({ ...prev, [side]: { ...prev[side], [field]: value } }));
  const result = attempt(buildMix, s, "Configuraciones actualizadas automáticamente.");
  const error = result.ok ? "" : `Configuración no disponible: ${result.message}`;
  const ds = s.server === "debian";
  const name = s.name.trim() || "wg";

  const regenerateAll = () =>
    setS((prev) => ({
      ...prev,
      d: { ...prev.d, ...newKeys() },
      m: { ...prev.m, ...newKeys() },
      psk: newPsk(),
    }));

  const debianCard = (
    <Card index={ds ? "01" : "02"} title={`Extremo ${ds ? "A" : "B"} — Debian 13`}>
      <div className="space-y-4">
        <InstalledSwitch value={s.installed} onChange={set("installed")} />
        <p className="text-xs text-mute">
          {s.installed
            ? "Omite apt; comprueba que wg y wg-quick estén disponibles."
            : "Incluye apt update e instalación de wireguard-tools e iproute2."}
        </p>
        <Field label="IP del túnel / CIDR">
          <TextInput mono value={s.d.ip} onChange={setSide("d", "ip")} />
        </Field>
        <Field label="Redes locales (CIDR)">
          <TextArea rows={2} value={s.d.nets} onChange={setSide("d", "nets")} />
        </Field>
        <Toggle
          checked={s.forward}
          onChange={set("forward")}
          label="Habilitar forwarding IPv4 persistente en Debian"
        />
        <KeyField label="Private Key" value={s.d.priv} secret show={show} readOnly />
        <KeyField label="Public Key" value={s.d.pub} readOnly />
        <div className="border-t border-line pt-5">
          <h4 className="mb-3 text-sm font-bold text-ink">Instalador Debian (.sh)</h4>
          <ScriptOutput
            text={result.ok ? result.sh : ""}
            error={error}
            fileName={`${name}-debian.sh`}
            ext=".sh"
            tip={`Ejecútalo como root: sudo bash ${name}-debian.sh`}
            extra={
              <DownloadButton fileName={`${name}.conf`} text={result.ok ? result.conf : ""}>
                Descargar .conf
              </DownloadButton>
            }
          />
        </div>
      </div>
    </Card>
  );

  const mikrotikCard = (
    <Card index={ds ? "02" : "01"} title={`Extremo ${ds ? "B" : "A"} — MikroTik v7`}>
      <div className="space-y-4">
        <Field label="IP del túnel / CIDR">
          <TextInput mono value={s.m.ip} onChange={setSide("m", "ip")} />
        </Field>
        <Field label="Redes locales (CIDR)">
          <TextArea rows={2} value={s.m.nets} onChange={setSide("m", "nets")} />
        </Field>
        <KeyField label="Private Key" value={s.m.priv} secret show={show} readOnly />
        <KeyField label="Public Key" value={s.m.pub} readOnly />
        <div className="border-t border-line pt-5">
          <h4 className="mb-3 text-sm font-bold text-ink">Configuración MikroTik (.rsc)</h4>
          <ScriptOutput
            text={result.ok ? result.rsc : ""}
            error={error}
            fileName={`${name}-mikrotik.rsc`}
            ext=".rsc"
            tip="Winbox → New Terminal → pega (Ctrl+V) → Enter."
          />
        </div>
      </div>
    </Card>
  );

  return (
    <div className="space-y-5">
      <ModeHeader title="Debian ↔ MikroTik" subtitle="Conexión punto a punto · Debian 13 y RouterOS v7" />

      <Card>
        <Grid2>
          <Field label="Extremo A — receptor público">
            <Select
              value={s.server}
              onChange={set("server")}
              options={[
                { label: "Debian 13", value: "debian" },
                { label: "MikroTik v7", value: "mikrotik" },
              ]}
            />
          </Field>
          <Field label="Interfaz WireGuard">
            <TextInput mono value={s.name} onChange={set("name")} />
          </Field>
          <Field label="Endpoint público (IPv4)">
            <TextInput
              mono
              value={s.endpoint}
              onChange={set("endpoint")}
              placeholder="Ingresa la IP pública real"
              inputMode="decimal"
            />
          </Field>
          <PortField value={s.port} onChange={set("port")} onRandom={() => set("port")(randomHighPort(s.port))} />
        </Grid2>
        <div className="mt-5 space-y-4">
          <Notice>
            El extremo B inicia la conexión. Sustituye la IP de documentación por la IP pública real. Si el receptor
            está detrás de NAT, redirige el puerto UDP.
          </Notice>
          <div className="flex flex-wrap gap-2">
            <KeysButton onClick={regenerateAll} />
            <PskButton onClick={() => set("psk")(newPsk())} />
            <ShowKeysButton show={show} onToggle={() => setShow(!show)} />
          </div>
          <KeyField label="PSK compartida" value={s.psk} secret show={show} readOnly />
          <Status result={result} />
        </div>
      </Card>

      <Grid2 className="gap-5">
        {ds ? debianCard : mikrotikCard}
        {ds ? mikrotikCard : debianCard}
      </Grid2>

      <Notice>
        Debian: ejecuta el instalador como root (sudo bash archivo.sh). No sobrescribe una interfaz o archivo
        existente. El firewall Debian existente debe permitir UDP en el receptor y forwarding entre redes; el
        instalador no modifica políticas nftables/iptables. En MikroTik se abre el puerto receptor en posición 0;
        revisa también reglas forward y raw. Configura las rutas de retorno en los gateways LAN si corresponde. Los
        scripts contienen secretos: no los compartas.
      </Notice>
    </div>
  );
};

export default DebianMikrotik;
