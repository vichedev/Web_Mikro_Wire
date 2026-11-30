// Casillas ("chips") para una lista de redes: se agregan con Enter, coma,
// espacio o pegando varias de golpe; se quitan con la ×. Cada red se valida al
// entrar, una IP de host se convierte a su red (192.168.88.1/24 -> 192.168.88.0/24)
// y las repetidas se ignoran. El valor sigue siendo un texto "a, b, c".
import { useRef, useState } from "react";
import { Plus, Sparkles, X } from "lucide-react";
import { isValidCidr, isValidIp, networkOf, splitList } from "../lib/network";

const NetTagInput = ({ value, onChange, issueFor, onSuggest, placeholder, invalid }) => {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const inputRef = useRef(null);
  const tokens = splitList(value);

  const commit = (text) => {
    const parts = splitList(text);
    if (!parts.length) return;
    const have = new Set(tokens.map((t) => (isValidCidr(t) ? networkOf(t) : t)));
    const added = [];
    const bad = [];
    for (const raw of parts) {
      const cidr = isValidIp(raw) ? `${raw}/32` : raw;
      if (!isValidCidr(cidr)) {
        bad.push(raw);
        continue;
      }
      const net = networkOf(cidr);
      if (!have.has(net)) {
        have.add(net);
        added.push(net);
      }
    }
    if (added.length) onChange([...tokens, ...added].join(", "));
    setDraft(bad.join(" "));
    setError(bad.length ? `No es una red válida: ${bad.join(", ")}. Usa el formato 192.168.88.0/24.` : "");
  };

  const remove = (i) => {
    onChange(tokens.filter((_, j) => j !== i).join(", "));
    setError("");
  };

  const onKeyDown = (e) => {
    const commits = [",", ";", " "].includes(e.key) || e.key === "Enter" || (e.key === "Tab" && draft.trim());
    if (commits) {
      if (draft.trim()) {
        e.preventDefault();
        commit(draft);
      } else if (e.key === "Enter") e.preventDefault();
    } else if (e.key === "Backspace" && !draft && tokens.length) remove(tokens.length - 1);
  };

  const onPaste = (e) => {
    const text = e.clipboardData.getData("text");
    if (/[\s,;]/.test(text.trim())) {
      e.preventDefault();
      commit(text);
    }
  };

  return (
    <div className="space-y-2">
      <div
        onClick={() => inputRef.current?.focus()}
        className={`flex min-h-[3rem] cursor-text flex-wrap items-center gap-1.5 rounded-xl border bg-raised/60 px-2.5 py-2 transition focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15 ${
          invalid || error ? "border-bad/60" : "border-line"
        }`}
      >
        {tokens.map((t, i) => {
          const valid = isValidCidr(t);
          const net = valid ? networkOf(t) : t;
          const issue = valid ? issueFor?.(net) || "" : "No es una red válida.";
          return (
            <span
              key={`${t}-${i}`}
              title={issue || undefined}
              className={`inline-flex items-center gap-1 rounded-lg py-1 pl-2.5 pr-1 font-mono text-[12.5px] font-bold ring-1 ${
                issue
                  ? "bg-bad/15 text-bad ring-bad/40"
                  : "bg-accent/15 text-accent-text ring-accent/30"
              }`}
            >
              {net}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  remove(i);
                }}
                aria-label={`Quitar ${net}`}
                title="Quitar"
                className="rounded p-0.5 opacity-70 transition hover:bg-black/10 hover:opacity-100"
              >
                <X size={12} />
              </button>
            </span>
          );
        })}
        <input
          ref={inputRef}
          type="text"
          value={draft}
          spellCheck={false}
          onChange={(e) => {
            setDraft(e.target.value);
            if (error) setError("");
          }}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          onBlur={() => commit(draft)}
          placeholder={tokens.length ? "Agregar otra…" : placeholder}
          aria-label="Agregar una red"
          className="min-w-[9rem] flex-1 bg-transparent px-1 py-1 font-mono text-[13px] text-ink outline-none placeholder:text-mute/60"
        />
        {draft.trim() && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => commit(draft)}
            className="flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1 text-xs font-bold text-accent-ink"
          >
            <Plus size={12} /> Agregar
          </button>
        )}
      </div>

      {error && <p className="text-xs text-bad">{error}</p>}

      <div className="flex flex-wrap items-center gap-2 text-xs">
        {onSuggest && (
          <button
            type="button"
            onClick={() => commit(onSuggest())}
            className="flex items-center gap-1.5 rounded-lg border border-line bg-raised/50 px-2.5 py-1.5 font-semibold text-mute transition hover:border-accent hover:text-accent-text"
          >
            <Sparkles size={12} /> Sugerir una red libre
          </button>
        )}
        {tokens.length > 1 && (
          <button
            type="button"
            onClick={() => {
              onChange("");
              setError("");
            }}
            className="rounded-lg px-2 py-1.5 font-semibold text-mute transition hover:text-bad"
          >
            Quitar todas
          </button>
        )}
        <span className="text-mute/70">Enter, coma o espacio para agregar</span>
      </div>
    </div>
  );
};

export default NetTagInput;
