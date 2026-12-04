// Punto multipunto: un concentrador MikroTik y varias sedes MikroTik (hub &
// spoke), cada sede con su propia PSK y rutas estáticas.
//
// Pensado para muchas sedes: en vez de apilar una tarjeta por peer (con 50
// habría que hacer scroll sin fin), los peers van en una lista compacta con
// buscador y la ficha de UNO solo a su lado. La lista marca en rojo los que
// tienen errores.
import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { Button, ConfirmButton, Field, TextArea, TextInput, Toggle } from "../ui";
import {
  Card,
  Grid2,
  KeyField,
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
import {
  attempt,
  buildMp,
  mpPeerIssues,
  nextPeerIp,
  newKeys,
  newPsk,
  randomHighPort,
  splitNets,
} from "../../lib/generators";
import { downloadText } from "../../lib/output";

const makePeer = (hubIp, peers, id) => ({
  id,
  label: `Sede ${id}`,
  ip: nextPeerIp(hubIp, peers),
  nets: "",
  ...newKeys(),
  psk: newPsk(),
});

const initial = () => {
  const ip = "10.201.0.1/24";
  const peers = [];
  for (let id = 1; id <= 2; id++) peers.push(makePeer(ip, peers, id));
  return {
    name: "wg-hub",
    endpoint: "203.0.113.1",
    port: randomHighPort(),
    ip,
    nets: "192.168.66.0/24",
    inter: false,
    ...newKeys(),
    peers,
    seq: 3,
  };
};

const tip = "Winbox → New Terminal → pega (Ctrl+V) → Enter.";
const peerName = (p) => p.label?.trim() || `Peer ${p.id}`;

const Multipoint = () => {
  const [s, setS] = useState(initial);
  const [show, setShow] = useState(false);
  const [addError, setAddError] = useState("");
  const [selectedId, setSelectedId] = useState(1);
  const [query, setQuery] = useState("");
  const [onlyErrors, setOnlyErrors] = useState(false);
  const peersRef = useRef(null);

  const set = (field) => (value) => setS((prev) => ({ ...prev, [field]: value }));
  const setPeer = (id, patch) =>
    setS((prev) => ({ ...prev, peers: prev.peers.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
  const result = attempt(buildMp, s, "Configuraciones actualizadas. Revisa firewall y forwarding antes de aplicar.");
  const issues = mpPeerIssues(s);
  const errorCount = Object.keys(issues).length;
  const error = result.ok ? "" : `Configuración no disponible: ${result.message}`;
  const name = s.name.trim() || "wg";

  const selected = s.peers.find((p) => p.id === selectedId) ?? s.peers[0];
  const index = selected ? s.peers.indexOf(selected) : -1;

  // Añade `count` sedes seguidas y selecciona la última.
  const addPeers = (count) => {
    try {
      const peers = [...s.peers];
      for (let i = 0; i < count; i++) peers.push(makePeer(s.ip, peers, s.seq + i));
      setS((prev) => ({ ...prev, peers, seq: prev.seq + count }));
      setSelectedId(peers[peers.length - 1].id);
      setQuery("");
      setOnlyErrors(false);
      setAddError("");
    } catch (e) {
      setAddError(e.message);
    }
  };

  const removePeer = (id) => {
    const i = s.peers.findIndex((p) => p.id === id);
    const rest = s.peers.filter((p) => p.id !== id);
    setS((prev) => ({ ...prev, peers: prev.peers.filter((p) => p.id !== id) }));
    // Queda seleccionado el vecino, para seguir trabajando sin buscarlo.
    setSelectedId(rest[Math.min(i, rest.length - 1)]?.id ?? null);
  };

  // Desde el diagrama se salta a la ficha del peer.
  const pick = (id) => {
    setSelectedId(id);
    peersRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const downloadAll = () => {
    if (!result.ok) return;
    const files = [
      [`${name}-hub.rsc`, result.hub],
      ...s.peers.map((p) => [`${name}-peer-${p.id}.rsc`, result.spokes[p.id]]),
    ];
    // Un pequeño intervalo evita que el navegador bloquee descargas seguidas.
    files.forEach(([file, text], i) => setTimeout(() => downloadText(file, text), i * 250));
  };

  return (
    <div className="space-y-5">
      <ModeHeader title="Punto multipunto" subtitle="Un concentrador, múltiples sedes y rutas estáticas." />
      <Stats items={[["Topología", "Hub & spoke"], ["Peers", s.peers.length], ["Enrutamiento", "Estático"]]} />

      <Card index="01" title="Concentrador A">
        <Grid2>
          <Field label="Interfaz">
            <TextInput mono value={s.name} onChange={set("name")} />
          </Field>
          <PlatformField />
          <Field label="Endpoint público (IPv4)">
            <TextInput mono value={s.endpoint} onChange={set("endpoint")} inputMode="decimal" placeholder="203.0.113.1" />
          </Field>
          <PortField value={s.port} onChange={set("port")} onRandom={() => set("port")(randomHighPort(s.port))} />
          <Field label="IP del túnel / CIDR">
            <TextInput mono value={s.ip} onChange={set("ip")} />
          </Field>
          <Field label="Redes locales (CIDR)">
            <TextArea rows={2} value={s.nets} onChange={set("nets")} />
          </Field>
          <KeyField label="Private Key" value={s.priv} secret show={show} readOnly />
          <KeyField label="Public Key" value={s.pub} readOnly />
        </Grid2>
        <div className="mt-5 space-y-4">
          <Toggle
            checked={s.inter}
            onChange={set("inter")}
            label="Incluir rutas entre sedes"
            desc="Requiere forwarding y firewall en el concentrador."
          />
          <div className="flex flex-wrap gap-2">
            <ConfirmButton
              quiet
              icon={<RefreshCw size={14} />}
              confirmText="Obliga a actualizar todos los peers."
              onConfirm={() => setS((prev) => ({ ...prev, ...newKeys() }))}
            >
              Regenerar claves del concentrador
            </ConfirmButton>
            <ShowKeysButton show={show} onToggle={() => setShow(!show)} />
          </div>
        </div>
        <div className="mt-6 border-t border-line pt-5">
          <h4 className="mb-3 text-sm font-bold text-ink">Configuración del concentrador A</h4>
          <ScriptOutput
            text={result.ok ? result.hub : ""}
            error={error}
            fileName={`${name}-hub.rsc`}
            ext=".rsc"
            tip={tip}
          />
        </div>
      </Card>

      <Card index="02" title="Topología">
        <div className="flex flex-col items-center gap-3">
          <div className="w-full max-w-xs">
            <Node title="Concentrador" subtitle={s.ip} />
          </div>
          <ArrowDown size={16} className="text-accent-text" />
          {/* Compacto y con scroll propio: con muchas sedes no alarga la página. */}
          <div className="flex max-h-44 w-full flex-wrap justify-center gap-2 overflow-y-auto p-1">
            {s.peers.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => pick(p.id)}
                title={issues[p.id] || `Ir a ${peerName(p)}`}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                  p.id === selected?.id
                    ? "border-accent bg-accent/10 text-ink"
                    : issues[p.id]
                      ? "border-bad/50 bg-bad/10 text-ink"
                      : "border-line bg-raised/40 text-ink hover:border-accent/60"
                }`}
              >
                <span className="font-semibold">{peerName(p)}</span>
                <span className="font-mono text-mute">{p.ip.split("/")[0]}</span>
              </button>
            ))}
          </div>
        </div>
      </Card>

      <div ref={peersRef} className="scroll-mt-6">
        <Card
          index="03"
          title={`Peers remotos (${s.peers.length})`}
          right={
            <div className="flex flex-wrap gap-2">
              <Button icon={<Download size={14} />} onClick={downloadAll} disabled={!result.ok}>
                Descargar todos
              </Button>
              <Button icon={<Plus size={14} />} onClick={() => addPeers(5)}>
                5 peers
              </Button>
              <Button variant="primary" icon={<Plus size={14} />} onClick={() => addPeers(1)}>
                Agregar peer
              </Button>
            </div>
          }
        >
          {addError && <p className="mb-4 text-sm font-semibold text-bad">{addError}</p>}
          {s.peers.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-mute">
              No hay peers. Pulsa <b className="text-ink">Agregar peer</b>.
            </p>
          ) : (
            <div className="grid gap-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
              <PeerList
                peers={s.peers}
                issues={issues}
                errorCount={errorCount}
                selectedId={selected?.id}
                onSelect={setSelectedId}
                query={query}
                onQuery={setQuery}
                onlyErrors={onlyErrors}
                onOnlyErrors={setOnlyErrors}
              />
              {selected && (
                <PeerDetail
                  peer={selected}
                  index={index}
                  total={s.peers.length}
                  issue={issues[selected.id]}
                  show={show}
                  onPrev={() => setSelectedId(s.peers[index - 1].id)}
                  onNext={() => setSelectedId(s.peers[index + 1].id)}
                  onChange={(patch) => setPeer(selected.id, patch)}
                  onRemove={() => removePeer(selected.id)}
                  script={result.ok ? result.spokes[selected.id] : ""}
                  error={error}
                  fileName={`${name}-peer-${selected.id}.rsc`}
                />
              )}
            </div>
          )}
        </Card>
      </div>

      <Status result={result} />
      <Notice>
        IPv4. Usa una interfaz nueva. Los scripts completos son para instalación inicial, no para reaplicar sobre
        equipos configurados. Para añadir sedes a un hub existente utiliza únicamente las líneas del nuevo peer y sus
        rutas. Verifica forwarding, firewall, rutas de retorno y disponibilidad del puerto. Las exportaciones contienen
        secretos. No se almacenan ni se envían por Internet.
      </Notice>
    </div>
  );
};

// Lista compacta de peers con buscador (nombre, IP o red) y filtro de errores.
// Se navega también con las flechas ↑ ↓ del teclado.
const PeerList = ({ peers, issues, errorCount, selectedId, onSelect, query, onQuery, onlyErrors, onOnlyErrors }) => {
  const listRef = useRef(null);
  const q = query.trim().toLowerCase();
  const visible = peers.filter(
    (p) =>
      (!onlyErrors || issues[p.id]) &&
      (!q || [peerName(p), p.ip, p.nets, `peer ${p.id}`].some((t) => t.toLowerCase().includes(q)))
  );

  // El seleccionado siempre a la vista dentro de la lista.
  useEffect(() => {
    listRef.current?.querySelector(`[data-id="${selectedId}"]`)?.scrollIntoView({ block: "nearest" });
  }, [selectedId]);

  const onKeyDown = (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const i = visible.findIndex((p) => p.id === selectedId);
    const next = visible[Math.max(0, Math.min(visible.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))];
    if (next) onSelect(next.id);
  };

  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-raised/20 lg:self-start">
      <div className="space-y-2 border-b border-line p-2.5">
        <div className="relative">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
          <input
            type="search"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Buscar nombre, IP o red"
            className="w-full rounded-lg border border-line bg-raised/60 py-2 pl-8 pr-3 text-sm text-ink outline-none placeholder:text-mute/60 focus:border-accent"
          />
        </div>
        {errorCount > 0 && (
          <button
            type="button"
            onClick={() => onOnlyErrors(!onlyErrors)}
            aria-pressed={onlyErrors}
            className={`flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
              onlyErrors ? "bg-bad text-white" : "bg-bad/10 text-bad hover:bg-bad/20"
            }`}
          >
            <AlertCircle size={13} />
            {errorCount} con errores · {onlyErrors ? "ver todos" : "ver solo estos"}
          </button>
        )}
      </div>

      <ul
        ref={listRef}
        role="listbox"
        aria-label="Peers"
        tabIndex={0}
        onKeyDown={onKeyDown}
        className="max-h-[28rem] space-y-1 overflow-y-auto p-1.5 outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
      >
        {visible.map((p) => {
          const active = p.id === selectedId;
          const nets = splitNets(p.nets).length;
          return (
            <li key={p.id} data-id={p.id} role="option" aria-selected={active}>
              <button
                type="button"
                tabIndex={-1}
                onClick={() => onSelect(p.id)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition ${
                  active ? "bg-accent text-accent-ink" : "text-ink hover:bg-raised"
                }`}
              >
                <span
                  className={`flex h-6 w-7 shrink-0 items-center justify-center rounded-md font-mono text-[10px] font-bold ${
                    active ? "bg-accent-ink/15" : "bg-raised text-mute"
                  }`}
                >
                  {p.id}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{peerName(p)}</span>
                  <span className={`block truncate font-mono text-[11px] ${active ? "opacity-75" : "text-mute"}`}>
                    {p.ip.split("/")[0]} · {nets ? `${nets} red${nets > 1 ? "es" : ""}` : "sin redes"}
                  </span>
                </span>
                {issues[p.id] && (
                  <AlertCircle size={15} className={`shrink-0 ${active ? "" : "text-bad"}`} aria-label="Con errores" />
                )}
              </button>
            </li>
          );
        })}
        {visible.length === 0 && <li className="px-3 py-6 text-center text-xs text-mute">Ningún peer coincide.</li>}
      </ul>

      <p className="border-t border-line px-3 py-2 text-[11px] text-mute">
        {visible.length === peers.length ? `${peers.length} peers` : `${visible.length} de ${peers.length} peers`} · ↑ ↓
        para moverte
      </p>
    </div>
  );
};

// Ficha del peer seleccionado: datos, claves y su configuración.
const PeerDetail = ({ peer, index, total, issue, show, onPrev, onNext, onChange, onRemove, script, error, fileName }) => (
  <article className="min-w-0 rounded-2xl border border-line bg-raised/20 p-5">
    <header className="mb-4 flex flex-wrap items-center gap-3">
      <h4 className="min-w-0 truncate font-bold text-ink">
        Peer {peer.id} <span className="font-normal text-mute">· {peerName(peer)}</span>
      </h4>
      <div className="ml-auto flex items-center gap-1.5">
        <Button icon={<ChevronLeft size={14} />} onClick={onPrev} disabled={index <= 0} aria-label="Peer anterior" />
        <span className="px-1 font-mono text-xs text-mute">
          {index + 1} de {total}
        </span>
        <Button
          icon={<ChevronRight size={14} />}
          onClick={onNext}
          disabled={index >= total - 1}
          aria-label="Peer siguiente"
        />
      </div>
    </header>

    {issue && (
      <p className="mb-4 flex items-start gap-1.5 rounded-xl border border-bad/30 bg-bad/10 px-3.5 py-2.5 text-xs font-semibold text-bad">
        <AlertCircle size={14} className="mt-px shrink-0" /> {issue}
      </p>
    )}

    <Grid2>
      <Field label="Nombre de sede">
        <TextInput value={peer.label} onChange={(v) => onChange({ label: v })} />
      </Field>
      <PlatformField />
      <Field label="IP túnel / CIDR">
        <TextInput mono value={peer.ip} onChange={(v) => onChange({ ip: v })} />
      </Field>
      <Field label="Redes locales (CIDR)">
        <TextArea rows={2} value={peer.nets} onChange={(v) => onChange({ nets: v })} />
      </Field>
      <KeyField label="Private Key" value={peer.priv} secret show={show} readOnly />
      <KeyField label="Public Key" value={peer.pub} readOnly />
      <KeyField label="PSK exclusiva" value={peer.psk} secret show={show} readOnly />
    </Grid2>

    <div className="mt-4 flex flex-wrap gap-2">
      <Button icon={<RefreshCw size={14} />} onClick={() => onChange({ ...newKeys(), psk: newPsk() })}>
        Regenerar claves
      </Button>
      <PskButton onClick={() => onChange({ psk: newPsk() })} />
      <ConfirmButton icon={<Trash2 size={14} />} confirmText="Se elimina la sede." onConfirm={onRemove}>
        Eliminar
      </ConfirmButton>
    </div>

    <div className="mt-5 border-t border-line pt-5">
      <h4 className="mb-3 text-sm font-bold text-ink">Configuración de este MikroTik</h4>
      <ScriptOutput text={script} error={error} fileName={fileName} ext=".rsc" tip={tip} />
    </div>
  </article>
);

export default Multipoint;
