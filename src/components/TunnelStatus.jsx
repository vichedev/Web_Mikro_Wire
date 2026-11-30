// "Estado del túnel": el usuario ejecuta un comando de solo lectura en el
// MikroTik, pega la respuesta y la app comprueba que la interfaz y los peers
// son los esperados y muestra el current endpoint y el last handshake reales.
import { AlertTriangle, CheckCircle2, Clock, Trash2, XCircle } from "lucide-react";
import { Button, Step, TextArea } from "./ui";
import { Terminal } from "./ui";
import { ifaceOf } from "../lib/site";
import {
  FRESH_HANDSHAKE_SECONDS,
  checkTunnelStatus,
  formatAge,
  formatBytes,
  statusCommand,
} from "../lib/tunnel";

const STATES = {
  ok: { label: "Conectado", tone: "text-ok bg-ok/15", Icon: CheckCircle2 },
  stale: { label: "Handshake antiguo", tone: "text-warn bg-warn/15", Icon: Clock },
  none: { label: "Sin handshake", tone: "text-bad bg-bad/15", Icon: XCircle },
  missing: { label: "Peer no encontrado", tone: "text-bad bg-bad/15", Icon: XCircle },
};

const TunnelStatus = ({ link, site, text, onChange }) => {
  const iface = ifaceOf(link);
  const result = text.trim() ? checkTunnelStatus(link, site, text) : null;

  return (
    <div className="space-y-5">
      <p className="text-sm text-mute">
        Lee del router la llave pública de la interfaz y, por cada peer, el{" "}
        <b className="text-ink">current endpoint</b> y el <b className="text-ink">last handshake</b>, y los
        compara con lo que la app espera.
      </p>

      <Step n="1" title="Pega esto en el MikroTik (solo lee)">
        <Terminal
          code={statusCommand(iface)}
          title="estado del túnel · solo lectura"
          tip="Ejecútalo cuando el enlace lleve unos segundos activo."
        />
      </Step>

      <Step n="2" title="Pega aquí lo que respondió">
        <TextArea
          value={text}
          onChange={onChange}
          rows={4}
          placeholder={"wgif|wg-oficina|<llave pública>|<puerto>\npeer|<llave pública>|<IP>|<puerto>|1m23s|<rx>|<tx>"}
        />
      </Step>

      {result && !result.recognized && (
        <p className="flex gap-1.5 text-xs text-warn">
          <AlertTriangle size={13} className="mt-0.5 shrink-0" />
          No se reconoce la salida. Pega las líneas que empiezan por <code>wgif|</code> y{" "}
          <code>peer|</code>. Si no apareció ninguna, la interfaz <code>{iface}</code> no existe en este
          router.
        </p>
      )}

      {result?.recognized && <Result result={result} site={site} onClear={() => onChange("")} />}
    </div>
  );
};

const Result = ({ result, site, onClear }) => {
  const { iface, peers, problems, warnings, ok } = result;
  return (
    <div className="space-y-4">
      <p className={`flex items-center gap-2 text-sm font-bold ${ok ? "text-ok" : "text-bad"}`}>
        {ok ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
        {ok ? "El túnel está arriba en este router." : "El túnel todavía no funciona en este router."}
      </p>

      {iface && (
        <div className="space-y-1.5 rounded-xl border border-line bg-raised/40 px-4 py-3 text-xs">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-mute">Interfaz</p>
          <Line label="Public Key" ok={iface.keyMatches}>
            <code className="break-all font-mono">{iface.publicKey}</code>
            {iface.keyMatches ? " · coincide con la app" : " · NO coincide con la app"}
          </Line>
          <Line label="Listen Port" ok={iface.portMatches}>
            <code className="font-mono">{iface.port || "?"}</code>
            {iface.portMatches ? " · coincide con la app" : ` · la app espera ${site.port}`}
          </Line>
        </div>
      )}

      <ul className="space-y-3">
        {peers.map((p) => (
          <PeerCard key={p.id} peer={p} />
        ))}
      </ul>

      {(problems.length > 0 || warnings.length > 0) && (
        <ul className="space-y-1.5 text-xs">
          {problems.map((m) => (
            <li key={m} className="flex gap-1.5 text-bad">
              <XCircle size={13} className="mt-0.5 shrink-0" /> {m}
            </li>
          ))}
          {warnings.map((m) => (
            <li key={m} className="flex gap-1.5 text-warn">
              <AlertTriangle size={13} className="mt-0.5 shrink-0" /> {m}
            </li>
          ))}
        </ul>
      )}

      <Button icon={<Trash2 size={12} />} onClick={onClear}>
        Borrar lectura
      </Button>
    </div>
  );
};

const PeerCard = ({ peer }) => {
  const { label, tone, Icon } = STATES[peer.state];
  const { current, handshake } = peer;
  const age = formatAge(handshake.seconds);
  const address = current.address ? `${current.address}${current.port ? `:${current.port}` : ""}` : "";
  const traffic = [
    peer.rx !== "" && `↓ ${formatBytes(peer.rx) || peer.rx}`,
    peer.tx !== "" && `↑ ${formatBytes(peer.tx) || peer.tx}`,
  ].filter(Boolean);

  return (
    <li className="space-y-2.5 rounded-xl border border-line bg-raised/40 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-bold text-ink">→ {peer.name}</span>
        <span className={`ml-auto flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold ${tone}`}>
          <Icon size={12} /> {label}
        </span>
      </div>

      {peer.state !== "missing" && (
        <dl className="grid grid-cols-[9rem_1fr] gap-x-3 gap-y-1 text-xs">
          <dt className="text-mute">Current Endpoint</dt>
          <dd className="break-all font-mono text-ink">{address || <span className="font-sans italic text-mute">—</span>}</dd>
          <dt className="text-mute">Last Handshake</dt>
          <dd className="text-ink">
            {handshake.text ? (
              <>
                <code className="font-mono">{handshake.text}</code>
                {age && ` · hace ${age}`}
                {handshake.seconds !== null && handshake.seconds <= FRESH_HANDSHAKE_SECONDS && " · reciente"}
              </>
            ) : (
              <span className="italic text-mute">nunca</span>
            )}
          </dd>
          {traffic.length > 0 && (
            <>
              <dt className="text-mute">Tráfico</dt>
              <dd className="text-ink">{traffic.join("  ")}</dd>
            </>
          )}
        </dl>
      )}

      {peer.notes.length > 0 && (
        <ul className="space-y-1 text-xs text-mute">
          {peer.notes.map((n) => (
            <li key={n} className="flex gap-1.5">
              <AlertTriangle size={13} className="mt-0.5 shrink-0 text-warn" /> {n}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
};

const Line = ({ label, ok, children }) => (
  <p className="flex items-baseline gap-2">
    <span className="w-20 shrink-0 text-mute">{label}</span>
    <span className={ok ? "text-ink" : "font-semibold text-bad"}>{children}</span>
  </p>
);

export default TunnelStatus;
