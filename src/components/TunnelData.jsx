// Los datos del túnel de un router, campo a campo: la interfaz con su clave
// pública y un peer por cada equipo remoto (clave pública del otro lado,
// allowed-address, preshared-key, endpoint...). Sirve para revisar lo instalado
// o para crearlo a mano. Cada valor se copia con un clic.
import { useState } from "react";
import { Check, Copy, Eye, EyeOff } from "lucide-react";
import { Pill } from "./ui";
import { useSecretClipboard } from "../hooks/useSecretClipboard";
import {
  FRESH_HANDSHAKE_SECONDS,
  tunnelDetails,
} from "../lib/tunnel";

// Quién inicia la conexión depende de cada peer: el que lleva Endpoint apunta
// al otro; el que no, espera a que llegue.
function intro(peers, port) {
  const names = (list) => list.map((p) => p.name).join(", ");
  const points = peers.filter((p) => p.endpointAddress);
  const waits = peers.filter((p) => !p.endpointAddress);
  const parts = [];
  if (points.length) parts.push(`Apunta a ${names(points)}: su peer lleva el Endpoint (IP y puerto del otro lado).`);
  if (waits.length)
    parts.push(
      `Espera la conexión de ${names(waits)} en UDP ${port}: su peer no lleva Endpoint, aprende la dirección cuando conecta.`
    );
  return parts.join(" ");
}

const TunnelData = ({ link, site }) => {
  const { iface, peers } = tunnelDetails(link, site);

  return (
    <div className="space-y-5">
      <p className="text-sm text-mute">
        {intro(peers, iface.listenPort)}
      </p>

      <Card title="Interfaz" badge={iface.name}>
        <Row label="name" value={iface.name} />
        <Row label="listen-port" value={iface.listenPort} />
        <Row label="mtu" value={iface.mtu} />
        <Row
          label="public-key"
          value={iface.publicKey}
          hint="La calcula el router a partir de la private-key. Es la que se pone como public-key del peer en el otro router."
        />
        <Row label="private-key" value={iface.privateKey} secret />
        <Row label="IP del túnel" value={iface.address} hint={`En IP → Addresses, sobre ${iface.name}.`} />
      </Card>

      {peers.map((p) => (
        <div key={p.id} className="space-y-3">
          <Card title="Peer" badge={`→ ${p.name}`}>
            <Row label="name" value={`to-${p.name}`} />
            <Row label="interface" value={iface.name} />
            <Row
              label="public-key"
              value={p.publicKey}
              hint={`La clave pública de ${p.name} (la de su interfaz), no la de este router.`}
            />
            <Row
              label="allowed-address"
              value={p.allowedAddress.split(",")}
              hint={`Lo calcula la app, no lo escribes tú: red del túnel + las LAN de ${p.name}. Solo ese tráfico entra y sale por este peer.`}
            />
            <Row
              label="preshared-key"
              value={p.presharedKey}
              secret
              empty="desactivada"
              hint="La misma en los dos extremos del peer."
            />
            <Row
              label="endpoint-address"
              value={p.endpointAddress}
              empty="vacío: espera su conexión"
            />
            <Row
              label="endpoint-port"
              value={p.endpointPort}
              empty="vacío: espera su conexión"
            />
            <Row label="persistent-keepalive" value={p.keepalive} empty="vacío" />
          </Card>

          <div className="rounded-2xl border border-dashed border-line px-5 py-4">
            <p className="mb-3 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-mute">
              Lo rellena el router al conectar
            </p>
            <dl className="grid gap-x-4 gap-y-2.5 text-sm sm:grid-cols-[11rem_1fr]">
              <Status
                label="current-endpoint-address"
                text={p.endpointAddress ? `Debe mostrar ${p.endpointAddress}.` : `La IP pública desde la que conecta ${p.name}.`}
              />
              <Status
                label="current-endpoint-port"
                text={
                  p.endpointPort
                    ? `Debe mostrar ${p.endpointPort}, el puerto de ${p.name}.`
                    : `El puerto de origen de ${p.name}: lo elige su sistema, puede ser cualquiera.`
                }
              />
              <Status
                label="last-handshake"
                text={`De hace menos de ${FRESH_HANDSHAKE_SECONDS / 60} min. Vacío = nunca ha conectado.`}
              />
            </dl>
          </div>
        </div>
      ))}
    </div>
  );
};

const Card = ({ title, badge, children }) => (
  <section className="overflow-hidden rounded-2xl border border-line bg-raised/30">
    <header className="flex items-center gap-2.5 border-b border-line px-4 py-3">
      <h3 className="text-sm font-bold text-ink">{title}</h3>
      <Pill tone="accent">{badge}</Pill>
    </header>
    <dl className="divide-y divide-line">{children}</dl>
  </section>
);

const Row = ({ label, value, secret, hint, empty = "—" }) => {
  const [shown, setShown] = useState(false);
  const [flash, setFlash] = useState(false);
  const secretClip = useSecretClipboard();
  const lines = Array.isArray(value) ? value : [value ?? ""];
  const has = lines.some(Boolean);
  const copyText = lines.filter(Boolean).join(",");
  const copied = secret ? secretClip.copied : flash;

  const copy = async () => {
    if (secret) return secretClip.copy(copyText);
    try {
      await navigator.clipboard.writeText(copyText);
      setFlash(true);
      setTimeout(() => setFlash(false), 1500);
    } catch {
      // Sin permiso de portapapeles: se puede seleccionar el texto a mano.
    }
  };

  return (
    <div className="grid gap-x-4 gap-y-1 px-4 py-3 sm:grid-cols-[10rem_1fr]">
      <dt className="pt-0.5 font-mono text-xs text-mute">{label}</dt>
      <dd className="min-w-0">
        <div className="flex items-start gap-2">
          <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
            {has ? (
              lines.map((line) => (
                <code
                  key={line}
                  className={`break-all font-mono text-[13px] text-ink ${
                    lines.length > 1 ? "rounded-md bg-raised px-2 py-0.5" : ""
                  }`}
                >
                  {secret && !shown ? "•".repeat(24) : line}
                </code>
              ))
            ) : (
              <span className="text-sm italic text-mute/70">{empty}</span>
            )}
          </div>
          {has && (
            <span className="flex shrink-0 gap-1">
              {secret && (
                <MiniButton onClick={() => setShown(!shown)} title={shown ? "Ocultar" : "Mostrar"}>
                  {shown ? <EyeOff size={14} /> : <Eye size={14} />}
                </MiniButton>
              )}
              <MiniButton onClick={copy} title="Copiar" active={copied}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
              </MiniButton>
            </span>
          )}
        </div>
        {secret && has && (
          <p className="mt-1 text-[11px] text-warn">
            Secreto: no lo pegues en chats ni capturas. Al copiarlo, el portapapeles se limpia a los{" "}
            {secretClip.clearAfterSeconds} s.
          </p>
        )}
        {hint && <p className="mt-1 text-xs text-mute">{hint}</p>}
      </dd>
    </div>
  );
};

const MiniButton = ({ onClick, title, active, children }) => (
  <button
    type="button"
    onClick={onClick}
    title={title}
    aria-label={title}
    className={`rounded-md p-1.5 transition ${
      active ? "bg-ok/15 text-ok" : "text-mute hover:bg-raised hover:text-ink"
    }`}
  >
    {children}
  </button>
);

const Status = ({ label, text }) => (
  <>
    <dt className="font-mono text-xs text-mute sm:pt-0.5">{label}</dt>
    <dd className="text-xs text-mute">{text}</dd>
  </>
);

export default TunnelData;
