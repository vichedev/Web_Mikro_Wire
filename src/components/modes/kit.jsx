// Piezas comunes de los cuatro modos (cabecera, tarjetas, puerto, claves,
// salida de scripts), construidas sobre el kit visual de ui.jsx.
import { CheckCircle2, Dices, Download, Eye, EyeOff, KeyRound, ShieldCheck, XCircle } from "lucide-react";
import { Button, Field, Panel, Pill, TextInput, Terminal } from "../ui";
import { downloadText } from "../../lib/output";

export const ModeHeader = ({ title, subtitle }) => (
  <header className="flex flex-wrap items-start justify-between gap-3">
    <div>
      <h1 className="text-2xl font-black tracking-tight text-ink sm:text-3xl">{title}</h1>
      <p className="mt-2 text-sm text-mute">{subtitle}</p>
    </div>
    <Pill tone="ok">● Modo local</Pill>
  </header>
);

// Tres métricas: topología, extremos/peers y enrutamiento.
export const Stats = ({ items }) => (
  <div className="grid gap-4 sm:grid-cols-3">
    {items.map(([label, value]) => (
      <Panel key={label} className="p-5">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-mute">{label}</p>
        <p className="mt-2 text-2xl font-black tracking-tight text-ink">{value}</p>
      </Panel>
    ))}
  </div>
);

export const Card = ({ index, title, right, children, className = "" }) => (
  <Panel className={`p-5 sm:p-6 ${className}`}>
    {(title || right) && (
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-baseline gap-2 text-base font-bold tracking-tight text-ink">
          {index && <span className="font-mono text-xs text-accent-text">{index} /</span>}
          {title}
        </h3>
        {right}
      </div>
    )}
    {children}
  </Panel>
);

export const Grid2 = ({ children, className = "" }) => (
  <div className={`grid gap-4 md:grid-cols-2 ${className}`}>{children}</div>
);

export const Notice = ({ children }) => (
  <p className="rounded-xl border border-line bg-raised/30 px-4 py-3 text-xs leading-relaxed text-mute">
    {children}
  </p>
);

// Plataforma fija del extremo (se muestra, no se elige).
export const PlatformField = ({ value = "MikroTik" }) => (
  <Field label="Plataforma">
    <TextInput value={value} onChange={() => {}} readOnly aria-readonly />
  </Field>
);

export const PortField = ({ label = "Puerto UDP", value, onChange, onRandom, hint }) => (
  <Field label={label} hint={hint}>
    <div className="flex gap-2">
      <div className="min-w-0 flex-1">
        <TextInput mono value={value} onChange={(v) => onChange(v.replace(/\D/g, ""))} inputMode="numeric" />
      </div>
      <Button icon={<Dices size={14} />} onClick={onRandom} title="Generar puerto aleatorio">
        Aleatorio
      </Button>
    </div>
  </Field>
);

// Clave WireGuard. Las privadas y la PSK se ocultan salvo con "Mostrar claves".
export const KeyField = ({ label, value, onChange, secret, show, readOnly }) => (
  <Field label={label}>
    <TextInput
      mono
      type={secret && !show ? "password" : "text"}
      value={value}
      onChange={onChange ?? (() => {})}
      readOnly={readOnly}
      autoComplete="off"
    />
  </Field>
);

export const ShowKeysButton = ({ show, onToggle }) => (
  <Button icon={show ? <EyeOff size={14} /> : <Eye size={14} />} onClick={onToggle} aria-pressed={show}>
    {show ? "Ocultar claves" : "Mostrar claves"}
  </Button>
);

export const KeysButton = ({ children = "Generar todas las claves", ...rest }) => (
  <Button variant="primary" icon={<KeyRound size={14} />} {...rest}>
    {children}
  </Button>
);

export const PskButton = (props) => (
  <Button icon={<ShieldCheck size={14} />} {...props}>
    Generar PSK
  </Button>
);

// Estado de la generación: verde si las configuraciones están listas.
export const Status = ({ result }) => (
  <p
    role="status"
    aria-live="polite"
    className={`flex items-start gap-1.5 text-sm font-semibold ${result.ok ? "text-ok" : "text-warn"}`}
  >
    {result.ok ? (
      <CheckCircle2 size={15} className="mt-0.5 shrink-0" />
    ) : (
      <XCircle size={15} className="mt-0.5 shrink-0" />
    )}
    {result.message}
  </p>
);

// Script generado (terminal con copiar, marcar y descargar) o el motivo por el
// que no se puede generar todavía.
export const ScriptOutput = ({ text, error, fileName, ext, tip, extra }) => {
  if (!text)
    return (
      <div className="rounded-2xl bg-[#07090d] px-4 py-6 font-mono text-xs text-white/50 ring-1 ring-white/10">
        {error || "Configuración pendiente: revisa los datos."}
      </div>
    );
  return (
    <div className="space-y-3">
      <Terminal
        code={text}
        title={`${fileName} · ${text.split("\n").length} líneas`}
        warning="Contiene claves privadas y la PSK. No lo pegues en chats ni capturas."
        tip={tip}
        onDownload={() => downloadText(fileName, text)}
        downloadName={`Descargar ${fileName}`}
        downloadExt={ext}
      />
      {extra}
    </div>
  );
};

export const DownloadButton = ({ fileName, text, children }) => (
  <Button icon={<Download size={14} />} onClick={() => downloadText(fileName, text)} disabled={!text}>
    {children}
  </Button>
);

// "¿WireGuard ya está instalado?" en un equipo Debian.
export const InstalledSwitch = ({ value, onChange }) => (
  <div className="space-y-1.5">
    <p className="text-xs font-semibold text-mute">¿WireGuard ya está instalado?</p>
    <div className="flex gap-1 rounded-xl bg-raised/60 p-1">
      {[
        [false, "No · Instalar"],
        [true, "Sí · Ya instalado"],
      ].map(([v, label]) => (
        <button
          key={label}
          type="button"
          onClick={() => onChange(v)}
          aria-pressed={value === v}
          className={`flex-1 rounded-lg px-3 py-2 text-xs font-bold transition ${
            value === v ? "bg-bg text-ink shadow-sm ring-1 ring-line" : "text-mute hover:text-ink"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  </div>
);

// Nodo del diagrama de topología.
export const Node = ({ title, subtitle }) => (
  <div className="min-w-0 flex-1 rounded-xl border border-line bg-raised/40 px-4 py-3 text-center">
    <p className="truncate text-sm font-bold text-ink">{title}</p>
    {subtitle && <p className="mt-1 truncate font-mono text-xs text-mute">{subtitle}</p>}
  </div>
);
