// Piezas de interfaz compartidas. Lenguaje visual: fondo con aurora, paneles de
// cristal, acento "accent" (lima eléctrico) y violeta, terminal siempre oscura.
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, ChevronDown, Copy, Download, Eye, EyeOff, TextSelect } from "lucide-react";
import { useSecretClipboard } from "../hooks/useSecretClipboard";

export const Panel = ({ className = "", children, ...rest }) => (
  <div className={`panel ${className}`} {...rest}>
    {children}
  </div>
);

// Título pequeño en mono, como una etiqueta de instrumento.
export const Eyebrow = ({ children, className = "" }) => (
  <p
    className={`font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-accent-text ${className}`}
  >
    {children}
  </p>
);

export const SectionHead = ({ index, title, right }) => (
  <div className="flex items-center justify-between gap-3 mb-4">
    <h2 className="flex items-baseline gap-2.5 font-bold text-ink text-lg tracking-tight">
      {index && <span className="font-mono text-xs text-accent-text">{index}</span>}
      {title}
    </h2>
    {right}
  </div>
);

// --- Campos ---

const inputBase =
  "w-full min-w-0 rounded-xl bg-raised/60 border px-3.5 py-2.5 text-sm text-ink placeholder:text-mute/60 outline-none transition focus:border-accent focus:ring-4 focus:ring-accent/15";

const inputClass = (invalid, mono) =>
  `${inputBase} ${invalid ? "border-bad/60" : "border-line"} ${mono ? "font-mono text-[13px]" : ""}`;

export const Field = ({ label, hint, error, className = "", children }) => (
  <label className={`flex flex-col gap-1.5 ${className}`}>
    <span className="text-xs font-semibold text-mute">{label}</span>
    {children}
    {error ? (
      <span className="text-xs text-bad">{error}</span>
    ) : (
      hint && <span className="text-xs text-mute/80">{hint}</span>
    )}
  </label>
);

export const TextInput = ({ value, onChange, mono, invalid, ...rest }) => (
  <input
    type="text"
    value={value ?? ""}
    onChange={(e) => onChange(e.target.value)}
    spellCheck={false}
    aria-invalid={invalid || undefined}
    className={inputClass(invalid, mono)}
    {...rest}
  />
);

// Input que no pisa lo que se está escribiendo: mientras tiene el foco muestra
// el borrador tal cual, y solo al salir se ve el valor normalizado.
export const DraftInput = ({ value, onChange, invalid, mono, ...rest }) => {
  const [draft, setDraft] = useState(null);
  return (
    <input
      type="text"
      spellCheck={false}
      value={draft ?? value ?? ""}
      onFocus={() => setDraft(value ?? "")}
      onChange={(e) => {
        const v = e.target.value;
        setDraft(v);
        if (v.trim()) onChange(v);
      }}
      onBlur={() => {
        if (draft !== null && !draft.trim()) onChange("");
        setDraft(null);
      }}
      aria-invalid={invalid || undefined}
      className={inputClass(invalid, mono)}
      {...rest}
    />
  );
};

export const TextArea = ({ value, onChange, rows = 4, ...rest }) => (
  <textarea
    value={value ?? ""}
    onChange={(e) => onChange(e.target.value)}
    rows={rows}
    spellCheck={false}
    className={`${inputClass(false, true)} text-xs resize-y`}
    {...rest}
  />
);

export const Select = ({ value, onChange, options }) => (
  <select
    value={value}
    onChange={(e) => onChange(e.target.value)}
    className={`${inputClass(false, false)} cursor-pointer`}
  >
    {options.map((opt) => (
      <option key={opt.value} value={opt.value} className="bg-bg text-ink">
        {opt.label}
      </option>
    ))}
  </select>
);

// Interruptor.
export const Toggle = ({ checked, onChange, label, desc }) => (
  <label className="flex items-start gap-3 cursor-pointer">
    <span className="relative mt-0.5 shrink-0">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span className="block h-5 w-9 rounded-full border border-line bg-raised transition peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:ring-4 peer-focus-visible:ring-accent/25" />
      <span className="absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-mute transition peer-checked:translate-x-4 peer-checked:bg-accent-ink" />
    </span>
    <span>
      <span className="block text-sm font-semibold text-ink">{label}</span>
      {desc && <span className="block text-xs text-mute mt-0.5">{desc}</span>}
    </span>
  </label>
);

// --- Botones ---

const VARIANTS = {
  primary:
    "bg-accent text-accent-ink font-bold hover:brightness-105 shadow-[0_0_28px_-8px_var(--accent)]",
  ghost: "bg-raised/70 text-ink border border-line hover:bg-raised",
  danger: "bg-bad/10 text-bad border border-bad/30 hover:bg-bad/20",
};

const SIZES = {
  sm: "px-2.5 py-1.5 text-xs rounded-lg gap-1.5",
  md: "px-4 py-2.5 text-sm rounded-xl gap-2",
};

export const Button = ({
  variant = "ghost",
  size = "sm",
  icon,
  children,
  className = "",
  ...rest
}) => (
  <button
    type="button"
    className={`inline-flex items-center justify-center font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
    {...rest}
  >
    {icon}
    {children}
  </button>
);

export const IconButton = ({ children, title, onClick, className = "" }) => (
  <button
    type="button"
    onClick={onClick}
    title={title}
    aria-label={title}
    className={`flex items-center justify-center rounded-xl border border-line bg-raised/70 px-3 text-ink transition hover:border-accent hover:text-accent-text ${className}`}
  >
    {children}
  </button>
);

// Acción destructiva en dos pasos: el primer clic pide confirmar, sin diálogos.
export const ConfirmButton = ({
  onConfirm,
  icon,
  children,
  confirmText = "¿Seguro?",
  quiet = false,
  disabled = false,
  title,
}) => {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);

  if (armed)
    return (
      <Button
        variant="danger"
        icon={icon}
        onClick={() => {
          setArmed(false);
          onConfirm();
        }}
      >
        {confirmText} Sí, confirmar
      </Button>
    );
  return (
    <Button
      variant={quiet ? "ghost" : "danger"}
      icon={icon}
      onClick={() => setArmed(true)}
      disabled={disabled}
      title={title}
    >
      {children}
    </Button>
  );
};

// Sección plegable ("Más opciones").
export const Disclosure = ({ title, children, defaultOpen = false }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-xl border border-line">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left text-xs font-semibold text-mute hover:text-ink"
      >
        {title}
        <ChevronDown size={14} className={`ml-auto transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div className="space-y-4 border-t border-line px-3.5 py-4">{children}</div>}
    </div>
  );
};

export const Pill = ({ tone = "mute", children }) => {
  const tones = {
    mute: "bg-raised text-mute",
    accent: "bg-accent text-accent-ink",
    accent2: "bg-accent2/15 text-accent2",
    ok: "bg-ok/15 text-ok",
    warn: "bg-warn/15 text-warn",
    bad: "bg-bad/15 text-bad",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${tones[tone]}`}
    >
      {children}
    </span>
  );
};

export const Callout = ({ tone = "warn", icon, title, children }) => {
  const tones = {
    warn: "border-warn/30 bg-warn/10 text-warn",
    bad: "border-bad/30 bg-bad/10 text-bad",
    info: "border-line bg-raised/50 text-mute",
  };
  return (
    <div className={`rounded-xl border px-4 py-3 ${tones[tone]}`}>
      {title && (
        <p className="mb-1 flex items-center gap-2 text-sm font-bold">
          {icon ?? <AlertTriangle size={15} />}
          {title}
        </p>
      )}
      <div className="text-xs leading-relaxed">{children}</div>
    </div>
  );
};

export const IssueList = ({ items }) => (
  <ul className="list-disc list-inside space-y-1">
    {items.map((item) => (
      <li key={item}>{item}</li>
    ))}
  </ul>
);

// Paso numerado dentro de un panel ("01 Copia el comando...").
export const Step = ({ n, title, children }) => (
  <div className="flex gap-3">
    <span className="pt-0.5 font-mono text-sm font-bold text-accent-text">0{n}</span>
    <div className="min-w-0 flex-1">
      <p className="mb-2 text-sm font-semibold text-ink">{title}</p>
      {children}
    </div>
  </div>
);

// Valor de solo lectura con botón de copiar (claves públicas, IPs...).
export const CopyField = ({ value, icon }) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Sin permiso de portapapeles: se puede seleccionar el texto a mano.
    }
  };
  return (
    <div className="flex items-center gap-2 rounded-xl border border-dashed border-line bg-raised/40 py-2 pl-3 pr-2">
      {icon && <span className="shrink-0 text-mute">{icon}</span>}
      <code className="min-w-0 flex-1 break-all font-mono text-xs text-ink">{value}</code>
      <button
        type="button"
        onClick={copy}
        title="Copiar"
        aria-label="Copiar"
        className={`shrink-0 rounded-md p-1.5 transition ${
          copied ? "bg-ok/15 text-ok" : "text-mute hover:bg-raised hover:text-ink"
        }`}
      >
        {copied ? <Check size={14} /> : <Copy size={14} />}
      </button>
    </div>
  );
};

// Valor secreto (PSK, llaves privadas): oculto por defecto, con ojo y copia
// segura (el portapapeles se limpia solo).
export const SecretField = ({ value }) => {
  const [shown, setShown] = useState(false);
  const { copied, copy } = useSecretClipboard();
  return (
    <div className="flex items-center gap-2 rounded-xl border border-line bg-raised/40 py-2 pl-3 pr-2">
      <code className="min-w-0 flex-1 break-all font-mono text-xs text-ink">
        {shown ? value : "•".repeat(32)}
      </code>
      <button
        type="button"
        onClick={() => setShown(!shown)}
        title={shown ? "Ocultar" : "Mostrar"}
        aria-label={shown ? "Ocultar" : "Mostrar"}
        className="shrink-0 rounded-md p-1.5 text-mute transition hover:bg-raised hover:text-ink"
      >
        {shown ? <EyeOff size={14} /> : <Eye size={14} />}
      </button>
      <button
        type="button"
        onClick={() => copy(value)}
        title="Copiar"
        aria-label="Copiar"
        className={`shrink-0 rounded-md p-1.5 transition ${
          copied ? "bg-ok/15 text-ok" : "text-mute hover:bg-raised hover:text-ink"
        }`}
      >
        {copied ? <Check size={14} /> : <Copy size={14} />}
      </button>
    </div>
  );
};

// --- Terminal ---

// Resaltado mínimo de RouterOS: comentarios atenuados, rutas en accent, "clave="
// en violeta y cadenas entre comillas en tono cálido.
const TOKEN = /("[^"]*")|([\w-]+)=|(?<![\w"])(\/[a-z][\w-]*(?:\/[\w-]+)*)/g;

function highlight(line) {
  if (/^\s*#/.test(line)) return <span className="text-white/35">{line}</span>;
  const out = [];
  let last = 0;
  for (const m of line.matchAll(TOKEN)) {
    if (m.index > last) out.push(line.slice(last, m.index));
    if (m[1]) out.push(<span key={m.index} className="text-amber-200/90">{m[1]}</span>);
    else if (m[2])
      out.push(
        <span key={m.index}>
          <span className="text-violet-300">{m[2]}</span>=
        </span>
      );
    else out.push(<span key={m.index} className="text-[#8ab4ff]">{m[3]}</span>);
    last = m.index + m[0].length;
  }
  if (last < line.length) out.push(line.slice(last));
  return out;
}

// Terminal para copiar o marcar scripts. El portapapeles se limpia solo tras
// copiar (los scripts de instalación llevan llaves privadas).
export const Terminal = ({ code, title, tip, warning, onDownload, downloadName, downloadExt = ".rsc" }) => {
  const { copied, failed, copy, clearAfterSeconds } = useSecretClipboard();
  const ref = useRef(null);
  const lines = code.split("\n");

  const selectAll = () => {
    const sel = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(ref.current);
    sel.removeAllRanges();
    sel.addRange(range);
  };

  return (
    <div className="overflow-hidden rounded-2xl bg-[#07090d] shadow-2xl shadow-black/40 ring-1 ring-white/10">
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 px-4 py-2.5">
        <div className="flex gap-1.5" aria-hidden>
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-sky-400/80" />
        </div>
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-white/45">{title}</span>
        <button
          type="button"
          onClick={selectAll}
          title="Marcar todo el script"
          className="flex items-center gap-1.5 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-white/70 transition hover:bg-white/10"
        >
          <TextSelect size={14} /> Marcar
        </button>
        {onDownload && (
          <button
            type="button"
            onClick={onDownload}
            title={downloadName}
            className="flex items-center gap-1.5 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-white/70 transition hover:bg-white/10"
          >
            <Download size={14} /> {downloadExt}
          </button>
        )}
        <button
          type="button"
          onClick={() => copy(code)}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
            copied
              ? "bg-sky-400/20 text-sky-300"
              : "bg-[#6ea1ff] text-[#06101f] hover:brightness-105"
          }`}
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copied ? "Copiado" : "Copiar script"}
        </button>
      </div>

      {warning && (
        <p className="flex items-start gap-1.5 border-b border-white/10 bg-amber-400/5 px-4 py-2 text-xs text-amber-300/90">
          <AlertTriangle size={13} className="mt-0.5 shrink-0" />
          <span>
            {warning} El portapapeles se limpia solo a los {clearAfterSeconds} s tras copiar.
          </span>
        </p>
      )}
      {failed && (
        <p className="border-b border-white/10 px-4 py-2 text-xs text-rose-300">
          No se pudo copiar. Pulsa «Marcar» y copia con Ctrl+C.
        </p>
      )}

      <div className="flex max-h-[52vh] overflow-auto py-4 font-mono text-[12.5px] leading-6">
        <div aria-hidden className="select-none pl-4 pr-3 text-right text-white/20">
          {lines.map((_, i) => (
            <div key={i}>{i + 1}</div>
          ))}
        </div>
        <div ref={ref} className="min-w-0 flex-1 pr-5 text-white/80">
          {lines.map((line, i) => (
            <div key={i} className="whitespace-pre">
              {line ? highlight(line) : " "}
            </div>
          ))}
        </div>
      </div>

      {tip && (
        <p className="border-t border-white/10 px-4 py-2.5 font-mono text-[11px] text-white/45">
          <span className="text-[#8ab4ff]">›</span> {tip}
        </p>
      )}
    </div>
  );
};
