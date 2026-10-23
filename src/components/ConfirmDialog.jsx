import { useCallback, useEffect, useId, useRef, useState } from "react";
import { AlertTriangle, Check, Copy, X } from "lucide-react";
import { ConfirmContext } from "../hooks/useConfirm";

// Proveedor global de confirmaciones. Solo hay un modal abierto a la vez: si
// llega otra petición, la anterior se da por cancelada.
export function ConfirmProvider({ children }) {
  const [request, setRequest] = useState(null);
  const pending = useRef(null);

  const confirm = useCallback(
    (options) =>
      new Promise((resolve) => {
        pending.current?.(false);
        pending.current = resolve;
        setRequest(options);
      }),
    []
  );

  const close = (result) => {
    pending.current?.(result);
    pending.current = null;
    setRequest(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {request && <ConfirmDialog {...request} onClose={close} />}
    </ConfirmContext.Provider>
  );
}

const TONES = {
  danger: {
    icon: "bg-rose-100 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 ring-rose-200 dark:ring-rose-500/20",
    button: "bg-rose-600 hover:bg-rose-500 shadow-rose-600/20 focus-visible:ring-rose-500/40",
  },
  warning: {
    icon: "bg-amber-100 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300 ring-amber-200 dark:ring-amber-500/20",
    button: "bg-amber-600 hover:bg-amber-500 shadow-amber-600/20 focus-visible:ring-amber-500/40",
  },
};

// Se apoya en <dialog> nativo con showModal(): el navegador atrapa el foco,
// deja el fondo inerte y lo pinta en la capa superior.
function ConfirmDialog({
  title,
  description,
  code,
  icon,
  tone = "danger",
  confirmLabel = "Aceptar",
  cancelLabel = "Cancelar",
  onClose,
}) {
  const ref = useRef(null);
  const cancelRef = useRef(null);
  const titleId = useId();
  const descId = useId();
  const styles = TONES[tone] || TONES.danger;

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    // Foco en "Cancelar": un Enter distraído nunca ejecuta la acción destructiva.
    cancelRef.current?.focus();
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      if (dialog.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      // Escape dispara "cancel": lo tratamos como Cancelar.
      onCancel={(e) => {
        e.preventDefault();
        onClose(false);
      }}
      // Un clic en el fondo oscuro tiene como destino el propio <dialog>.
      onClick={(e) => {
        if (e.target === ref.current) onClose(false);
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md p-0 rounded-3xl bg-transparent text-slate-800 dark:text-slate-100 backdrop:bg-slate-950/60 backdrop:backdrop-blur-sm animate-dialog-in"
    >
      <div className="relative rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-2xl p-6 sm:p-7">
        <button
          type="button"
          onClick={() => onClose(false)}
          aria-label="Cerrar"
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
        >
          <X size={18} />
        </button>

        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ring-1 mb-5 ${styles.icon}`}>
          {icon || <AlertTriangle size={22} />}
        </div>

        <h2 id={titleId} className="text-lg font-bold text-slate-900 dark:text-white pr-8 break-words">
          {title}
        </h2>

        {description && (
          <div id={descId} className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300 space-y-2">
            {description}
          </div>
        )}

        {code && <CommandBox code={code} />}

        <div className="mt-7 flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
          <button
            ref={cancelRef}
            type="button"
            onClick={() => onClose(false)}
            className="px-5 py-2.5 rounded-xl font-bold text-sm bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 hover:bg-slate-200 dark:hover:bg-white/10 transition-colors outline-none focus-visible:ring-4 focus-visible:ring-slate-400/30"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => onClose(true)}
            className={`px-5 py-2.5 rounded-xl font-bold text-sm text-white shadow-lg transition-colors outline-none focus-visible:ring-4 ${styles.button}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}

// Comando de RouterOS copiable (no es un secreto: no hace falta limpiar el
// portapapeles).
function CommandBox({ code }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Sin portapapeles (p. ej. HTTP): el texto queda seleccionable.
    }
  };

  return (
    <div className="mt-4 flex items-stretch gap-2">
      <pre className="flex-1 min-w-0 overflow-x-auto rounded-xl bg-[#0F172A] dark:bg-black/50 border border-slate-800 dark:border-white/10 px-4 py-3 text-xs font-mono text-blue-100">
        {code}
      </pre>
      <button
        type="button"
        onClick={copy}
        aria-label="Copiar comando"
        title="Copiar comando"
        className={`px-3 rounded-xl transition-colors ${
          copied
            ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
            : "bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10"
        }`}
      >
        {copied ? <Check size={16} /> : <Copy size={16} />}
      </button>
    </div>
  );
}
