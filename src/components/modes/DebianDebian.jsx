// Debian 13 ↔ Debian 13, punto a punto. El receptor (A o B) escucha; el otro
// inicia el túnel.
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
import { attempt, buildDd, newKeys, newPsk, randomHighPort } from "../../lib/generators";

const side = (ip, nets) => ({ ip, nets, installed: false, forward: true, ...newKeys() });

const initial = () => ({
  server: "A",
  name: "wg-site",
  endpoint: "203.0.113.1",
  port: randomHighPort(),
  psk: newPsk(),
  A: side("10.203.0.1/30", "192.168.66.0/24"),
  B: side("10.203.0.2/30", "172.16.0.0/29"),
});

const DebianDebian = () => {
  const [s, setS] = useState(initial);
  const [show, setShow] = useState(false);
  const set = (field) => (value) => setS((prev) => ({ ...prev, [field]: value }));
  const setSide = (x, field) => (value) => setS((prev) => ({ ...prev, [x]: { ...prev[x], [field]: value } }));
  const result = attempt(buildDd, s, "Configuraciones actualizadas automáticamente.");
  const error = result.ok ? "" : `Configuración no disponible: ${result.message}`;
  const name = s.name.trim() || "wg";

  const regenerateAll = () =>
    setS((prev) => ({ ...prev, A: { ...prev.A, ...newKeys() }, B: { ...prev.B, ...newKeys() }, psk: newPsk() }));

  return (
    <div className="space-y-5">
      <ModeHeader title="Debian ↔ Debian" subtitle="Conexión punto a punto · Debian 13 · Rutas estáticas IPv4" />

      <Card>
        <Grid2>
          <Field label="Extremo receptor público">
            <Select
              value={s.server}
              onChange={set("server")}
              options={[
                { label: "A", value: "A" },
                { label: "B", value: "B" },
              ]}
            />
          </Field>
          <Field label="Interfaz WireGuard">
            <TextInput mono value={s.name} onChange={set("name")} />
          </Field>
          <Field label="Endpoint público (IPv4)">
            <TextInput mono value={s.endpoint} onChange={set("endpoint")} inputMode="decimal" />
          </Field>
          <PortField value={s.port} onChange={set("port")} onRandom={() => set("port")(randomHighPort(s.port))} />
        </Grid2>
        <div className="mt-5 space-y-4">
          <Notice>Sustituye la IP de ejemplo por la IP pública del receptor. El otro extremo inicia el túnel.</Notice>
          <KeyField label="PSK compartida" value={s.psk} secret show={show} readOnly />
          <div className="flex flex-wrap gap-2">
            <KeysButton onClick={regenerateAll} />
            <PskButton onClick={() => set("psk")(newPsk())} />
            <ShowKeysButton show={show} onToggle={() => setShow(!show)} />
          </div>
          <Status result={result} />
        </div>
      </Card>

      <Grid2 className="gap-5">
        {["A", "B"].map((x) => (
          <Card key={x} title={`Debian ${x} — ${x === s.server ? "Receptor" : "Iniciador"}`}>
            <div className="space-y-4">
              <InstalledSwitch value={s[x].installed} onChange={setSide(x, "installed")} />
              <Field label="IP del túnel / CIDR">
                <TextInput mono value={s[x].ip} onChange={setSide(x, "ip")} />
              </Field>
              <Field label="Redes locales (CIDR)">
                <TextArea rows={2} value={s[x].nets} onChange={setSide(x, "nets")} />
              </Field>
              <Toggle
                checked={s[x].forward}
                onChange={setSide(x, "forward")}
                label="Habilitar forwarding IPv4 persistente"
              />
              <KeyField label="Private Key" value={s[x].priv} secret show={show} readOnly />
              <KeyField label="Public Key" value={s[x].pub} readOnly />
              <div className="border-t border-line pt-5">
                <h4 className="mb-3 text-sm font-bold text-ink">Instalador Debian {x} (.sh)</h4>
                <ScriptOutput
                  text={result.ok ? result[x].sh : ""}
                  error={error}
                  fileName={`${name}-debian-${x}.sh`}
                  ext=".sh"
                  tip={`Ejecútalo como root: sudo bash ${name}-debian-${x}.sh`}
                  extra={
                    <DownloadButton fileName={`${name}-debian-${x}.conf`} text={result.ok ? result[x].conf : ""}>
                      Descargar .conf
                    </DownloadButton>
                  }
                />
              </div>
            </div>
          </Card>
        ))}
      </Grid2>

      <Notice>
        Ejecuta cada instalador como root. No sobrescribe túneles existentes. Permite el puerto UDP en el firewall del
        receptor y forwarding en ambos servidores según tus políticas. Revisa las rutas de retorno de las LAN. Los
        scripts contienen secretos.
      </Notice>
    </div>
  );
};

export default DebianDebian;
