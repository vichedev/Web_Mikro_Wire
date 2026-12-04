// Punto a punto: MikroTik A (servidor, escucha) ↔ MikroTik B (peer, inicia).
import { useState } from "react";
import { Field, TextArea, TextInput } from "../ui";
import {
  Card,
  Grid2,
  KeyField,
  KeysButton,
  ModeHeader,
  Node,
  Notice,
  PlatformField,
  PortField,
  PskButton,
  ScriptOutput,
  ShowKeysButton,
  Stats,
  Status,
} from "./kit";
import { attempt, buildPtp, hostLabel, newKeys, newPsk, randomHighPort } from "../../lib/generators";

const initial = () => {
  const a = newKeys();
  const b = newKeys();
  return {
    name: "wg-site",
    port: randomHighPort(),
    keep: "25",
    endpoint: "205.235.6.129",
    ipA: "10.200.0.1/30",
    ipB: "10.200.0.2/30",
    netA: "192.168.66.0/24",
    netB: "172.16.0.0/29",
    privA: a.priv,
    pubA: a.pub,
    privB: b.priv,
    pubB: b.pub,
    psk: newPsk(),
  };
};

const PointToPoint = () => {
  const [s, setS] = useState(initial);
  const [show, setShow] = useState(false);
  const set = (field) => (value) => setS((prev) => ({ ...prev, [field]: value }));
  const result = attempt(buildPtp, s, "Configuraciones generadas. Revisa firewall y rutas antes de aplicar.");

  const regenerateAll = () => {
    const a = newKeys();
    const b = newKeys();
    setS((prev) => ({ ...prev, privA: a.priv, pubA: a.pub, privB: b.priv, pubB: b.pub, psk: newPsk() }));
  };

  return (
    <div className="space-y-5">
      <ModeHeader title="Nueva conexión WireGuard" subtitle="Configura dos extremos y sus redes enrutadas." />
      <Stats items={[["Topología", "Site-to-site"], ["Extremos", "02"], ["Enrutamiento", "Estático"]]} />

      <Card>
        <Grid2>
          <Field label="Nombre del túnel">
            <TextInput mono value={s.name} onChange={set("name")} />
          </Field>
          <PortField
            label="Puerto UDP del servidor"
            value={s.port}
            onChange={set("port")}
            onRandom={() => set("port")(randomHighPort(s.port))}
            hint="Rango automático: 49152–65535. Editable manualmente."
          />
        </Grid2>
        <div className="mt-5 flex items-center gap-3">
          <Node title="▣ Extremo A" subtitle={`MikroTik · ${hostLabel(s.ipA)}`} />
          <div className="flex-1 border-t-2 border-dashed border-accent pt-2 text-center text-xs font-semibold text-accent-text">
            WireGuard · cifrado
          </div>
          <Node title="▣ Extremo B" subtitle={`MikroTik · ${hostLabel(s.ipB)}`} />
        </div>
      </Card>

      <Grid2 className="gap-5">
        <Card index="01" title="Extremo A — servidor">
          <div className="space-y-4">
            <PlatformField />
            <Field label="Endpoint público (IPv4)">
              <TextInput mono value={s.endpoint} onChange={set("endpoint")} inputMode="decimal" />
            </Field>
            <Field label="IP del túnel / CIDR">
              <TextInput mono value={s.ipA} onChange={set("ipA")} />
            </Field>
            <Field label="Redes locales (CIDR, separadas por coma)">
              <TextArea rows={2} value={s.netA} onChange={set("netA")} />
            </Field>
            <KeyField label="Clave privada" value={s.privA} onChange={set("privA")} secret show={show} />
            <KeyField label="Clave pública" value={s.pubA} onChange={set("pubA")} />
          </div>
        </Card>
        <Card index="02" title="Extremo B — peer">
          <div className="space-y-4">
            <PlatformField />
            <Field label="Persistent keepalive (segundos)">
              <TextInput
                mono
                value={s.keep}
                onChange={(v) => set("keep")(v.replace(/\D/g, ""))}
                inputMode="numeric"
              />
            </Field>
            <Field label="IP del túnel / CIDR">
              <TextInput mono value={s.ipB} onChange={set("ipB")} />
            </Field>
            <Field label="Redes locales (CIDR, separadas por coma)">
              <TextArea rows={2} value={s.netB} onChange={set("netB")} />
            </Field>
            <KeyField label="Clave privada" value={s.privB} onChange={set("privB")} secret show={show} />
            <KeyField label="Clave pública" value={s.pubB} onChange={set("pubB")} />
          </div>
        </Card>
      </Grid2>

      <Card index="03" title="Seguridad y generación">
        <div className="space-y-4">
          <Notice>
            MikroTik A: se genera una regla IPv4 input UDP en posición 0 con el puerto seleccionado.
          </Notice>
          <KeyField label="Pre-shared key (obligatoria)" value={s.psk} onChange={set("psk")} secret show={show} />
          <div className="flex flex-wrap gap-2">
            <KeysButton onClick={regenerateAll}>Generar todas las claves</KeysButton>
            <PskButton onClick={() => set("psk")(newPsk())} />
            <ShowKeysButton show={show} onToggle={() => setShow(!show)} />
          </div>
          <Status result={result} />
          <p className="text-xs text-mute">
            Las claves X25519 se generan localmente en el navegador. También puedes ingresar claves existentes. No
            se guardan ni se envían a servidores.
          </p>
        </div>
      </Card>

      <Grid2 className="gap-5">
        <Card title="Configuración extremo A">
          <ScriptOutput
            text={result.ok ? result.A : ""}
            fileName={`${s.name.trim() || "wg"}-A.rsc`}
            ext=".rsc"
            tip="Winbox → New Terminal → pega (Ctrl+V) → Enter."
          />
        </Card>
        <Card title="Configuración extremo B">
          <ScriptOutput
            text={result.ok ? result.B : ""}
            fileName={`${s.name.trim() || "wg"}-B.rsc`}
            ext=".rsc"
            tip="Winbox → New Terminal → pega (Ctrl+V) → Enter."
          />
        </Card>
      </Grid2>

      <Notice>
        Boceto IPv4: comprueba rutas de retorno, ausencia de redes solapadas, reglas de firewall y forwarding en ambos
        extremos. No aplica cambios en equipos ni modifica reglas existentes. Los archivos generados contienen claves
        privadas; protégelos.
      </Notice>
    </div>
  );
};

export default PointToPoint;
