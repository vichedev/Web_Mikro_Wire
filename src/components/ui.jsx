// Piezas de interfaz compartidas. Mismo lenguaje visual que la portada:
// acento cian, tarjetas translúcidas y terminal oscura.
import { useState } from "react";
import { AlertTriangle, Check, Copy } from "lucide-react";
import { useSecretClipboard } from "../hooks/useSecretClipboard";

const SIZES = {
  normal: "px-4 py-3 rounded-xl",
  compact: "px-3 py-2 rounded-lg text-sm",
};

const inputClass = (extra = "", { invalid = false, size = "normal" } = {}) =>
  `w-full min-w-0 ${SIZES[size]} bg-white dark:bg-slate-950/60 border ${
    invalid
      ? "border-rose-300 dark:border-rose-500/50"
      : "border-slate-200 dark:border-white/10"
  } text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:ring-4 focus:ring-cyan-500/15 focus:border-cyan-500 outline-none transition-all ${extra}`;

// Tarjeta base, como la ilustración de la portada.
export const Card = ({ className = "", children, ...rest }) => (
  <div
    className={`rounded-3xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-slate-900/70 backdrop-blur-xl shadow-xl shadow-slate-900/5 dark:shadow-black/30 ${className}`}
    {...rest}
  >
    {children}
  </div>
);

// Título pequeño en mayúsculas con raya, como el de la portada.
export const Eyebrow = ({ children, className = "" }) => (
  <p
    className={`inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-700 dark:text-cyan-300 ${className}`}
  >
    <span className="h-px w-8 bg-current" />
    {children}
  </p>
);

// Icono de router en cuadro oscuro: la "marca" de cada sede.
export const RouterTile = ({ icon, size = "md", ring = "" }) => (
  <span
    className={`relative shrink-0 rounded-2xl bg-slate-900 dark:bg-slate-800 ring-1 ring-slate-900/10 dark:ring-white/10 flex items-center justify-center shadow-lg text-cyan-400 ${
      size === "lg" ? "w-16 h-16" : size === "sm" ? "w-10 h-10 rounded-xl" : "w-14 h-14"
    } ${ring}`}
  >
    {icon}
  </span>
);

// Input que no pisa lo que se está escribiendo: mientras tiene el foco muestra
// el borrador tal cual, y solo al salir se ve el valor normalizado.
export const DraftInput = ({ value, onChange, invalid, compact, selectOnFocus, ...rest }) => {
  const [draft, setDraft] = useState(null);
  return (
    <input
      type="text"
      spellCheck={false}
      value={draft ?? value ?? ""}
      onFocus={(e) => {
        setDraft(value ?? "");
        if (selectOnFocus) e.target.select();
      }}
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
      className={inputClass("", { invalid, size: compact ? "compact" : "normal" })}
      {...rest}
    />
  );
};

// Valor calculado que no se edita.
export const ReadOnly = ({ children }) => (
  <div className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-black/30 border border-dashed border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 font-mono text-sm break-all">
    {children}
  </div>
);

// `plain` usa un <div> en vez de <label>: necesario cuando el campo no tiene
// input propio o contiene un botón.
// `help`: botón de ayuda (<HelpButton topic="..." />) junto a la etiqueta.
export const Field = ({ label, hint, error, help, className = "", plain = false, children }) => {
  const Tag = plain ? "div" : "label";
  return (
    <Tag className={`flex flex-col gap-2 ${className}`}>
      <span className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">{label}</span>
        {help}
      </span>
      {children}
      {error ? (
        <span className="text-xs text-rose-600 dark:text-rose-400">{error}</span>
      ) : (
        hint && <span className="text-xs text-slate-500">{hint}</span>
      )}
    </Tag>
  );
};

export const TextInput = ({ value, onChange, mono, invalid, ...rest }) => (
  <input
    type="text"
    value={value ?? ""}
    onChange={(e) => onChange(e.target.value)}
    spellCheck={false}
    aria-invalid={invalid || undefined}
    className={inputClass(mono ? "font-mono text-sm" : "", { invalid })}
    {...rest}
  />
);

export const TextArea = ({ value, onChange, rows = 4, ...rest }) => (
  <textarea
    value={value ?? ""}
    onChange={(e) => onChange(e.target.value)}
    rows={rows}
    spellCheck={false}
    className={inputClass("font-mono text-xs resize-y")}
    {...rest}
  />
);

export const Select = ({ value, onChange, options }) => (
  <select
    value={value}
    onChange={(e) => onChange(e.target.value)}
    className={inputClass("cursor-pointer")}
  >
    {options.map((opt) => (
      <option key={opt.value} value={opt.value} className="bg-white dark:bg-slate-800">
        {opt.label}
      </option>
    ))}
  </select>
);

// Botón cuadrado junto a un input (dado, regenerar...).
export const IconButton = ({ onClick, title, children }) => (
  <button
    type="button"
    onClick={onClick}
    title={title}
    className="px-4 rounded-xl bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 ring-1 ring-cyan-500/30 hover:bg-cyan-500/20 transition-colors flex items-center justify-center"
  >
    {children}
  </button>
);

export const Toggle = ({ checked, onChange, title, desc, icon, help }) => (
  <label
    className={`flex items-start gap-3 rounded-2xl border px-4 py-3 cursor-pointer transition-colors ${
      checked
        ? "border-cyan-500/40 bg-cyan-500/5"
        : "border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-black/20"
    }`}
  >
    <input
      type="checkbox"
      checked={checked}
      onChange={onChange}
      className="mt-1 h-4 w-4 cursor-pointer accent-cyan-500"
    />
    <span>
      <span className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200 flex-wrap">
        {icon}
        {title}
        {help}
      </span>
      {desc && (
        <span className="block text-xs text-slate-500 dark:text-slate-400 mt-1">{desc}</span>
      )}
    </span>
  </label>
);

const TONES = {
  cyan: "border-cyan-500/30 bg-cyan-500/5 text-cyan-900 dark:text-cyan-100",
  amber:
    "border-amber-300 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-200",
  rose: "border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-800 dark:text-rose-200",
};

// Encabezado de sección: número en mono + título, como los pasos de la portada.
export const SectionTitle = ({ index, icon, title, right }) => (
  <div className="flex items-center justify-between gap-3 mb-6 flex-wrap">
    <div className="flex items-center gap-3">
      {index && (
        <span className="font-mono text-sm font-bold text-cyan-600 dark:text-cyan-400">
          {index}
        </span>
      )}
      <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
        {icon && <span className="text-cyan-600 dark:text-cyan-400">{icon}</span>}
        {title}
      </h3>
    </div>
    {right}
  </div>
);

export const Callout = ({ tone = "cyan", icon, title, children }) => (
  <div className={`rounded-2xl border px-5 py-4 ${TONES[tone]}`}>
    {title && (
      <p className="flex items-center gap-2 text-sm font-bold mb-1">
        {icon}
        {title}
      </p>
    )}
    <div className="text-xs leading-relaxed">{children}</div>
  </div>
);

export const IssueList = ({ items }) => (
  <ul className="list-disc list-inside space-y-1">
    {items.map((item) => (
      <li key={item}>{item}</li>
    ))}
  </ul>
);

export const SmallButton = ({ onClick, icon, children, tone = "slate", disabled, title }) => {
  const tones = {
    slate:
      "bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200 ring-slate-200 dark:ring-white/10 hover:bg-slate-200 dark:hover:bg-white/10",
    cyan: "bg-cyan-500 text-slate-950 ring-cyan-500 hover:bg-cyan-400 shadow-md shadow-cyan-500/20",
    rose: "bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-300 ring-rose-200 dark:ring-rose-500/20 hover:bg-rose-100 dark:hover:bg-rose-500/20",
  };
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg ring-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${tones[tone]}`}
    >
      {icon}
      {children}
    </button>
  );
};

// Terminal con copia segura (el portapapeles se limpia solo). Mismo aspecto
// que la mini terminal de la portada.
export const CodeBlock = ({ code, label, prompt, warning }) => {
  const { copied, failed, copy, clearAfterSeconds } = useSecretClipboard();
  return (
    <div>
      {warning && (
        <p className="text-xs text-amber-600 dark:text-amber-400 mb-3 px-1 flex items-start gap-1.5">
          <AlertTriangle size={12} className="mt-0.5 shrink-0" />
          <span>
            {warning} El portapapeles se limpia solo a los {clearAfterSeconds} s tras copiar.
          </span>
        </p>
      )}
      {failed && (
        <p className="text-xs text-rose-600 dark:text-rose-400 mb-3 px-1">
          No se pudo copiar al portapapeles. Selecciona el texto y cópialo a mano.
        </p>
      )}
      <div className="rounded-2xl overflow-hidden bg-slate-950 ring-1 ring-slate-900/10 dark:ring-white/10 shadow-2xl shadow-slate-900/20">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-white/5">
          <div className="flex gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500/70" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400/70" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/70" />
          </div>
          <span className="text-xs font-mono text-slate-400 truncate">{label}</span>
          <button
            type="button"
            onClick={() => copy(code)}
            className={`ml-auto flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
              copied
                ? "bg-emerald-500/20 text-emerald-300"
                : "bg-white/5 text-slate-300 hover:bg-white/10"
            }`}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? "Copiado" : "Copiar"}
          </button>
        </div>
        <pre className="p-5 overflow-x-auto text-xs sm:text-[13px] font-mono leading-relaxed text-slate-300">
          {code.split("\n").map((line, i) => (
            <CodeLine key={i} line={line} />
          ))}
          {prompt && (
            <span className="block text-emerald-400 mt-1">
              {prompt} &gt;{" "}
              <span className="inline-block w-2 h-3.5 align-middle bg-emerald-400 animate-pulse" />
            </span>
          )}
        </pre>
      </div>
    </div>
  );
};

// Resaltado mínimo de RouterOS: comentarios atenuados y la ruta en cian.
const CodeLine = ({ line }) => {
  if (line.startsWith("#"))
    return <span className="block text-slate-500">{line}</span>;
  const m = line.match(/^(:do \{)?(\/[\w/-]+)(.*)$/);
  if (!m) return <span className="block">{line}</span>;
  return (
    <span className="block">
      {m[1] && <span className="text-amber-300">{m[1]}</span>}
      <span className="text-cyan-300">{m[2]}</span>
      {m[3]}
    </span>
  );
};
