// Modal informativo basado en <dialog> nativo (foco atrapado, Escape, fondo
// inerte). Se monta en <body> con un portal: así un clic dentro del modal no
// activa el <label> o el input del campo desde el que se abrió.
import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

const Modal = ({ title, eyebrow, icon, onClose, children, footer, size = "md" }) => {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      if (dialog.open) dialog.close();
    };
  }, []);

  return createPortal(
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={`m-auto w-[calc(100%-2rem)] ${size === "lg" ? "max-w-3xl" : "max-w-xl"} max-h-[calc(100vh-2rem)] p-0 rounded-3xl bg-transparent text-slate-700 dark:text-slate-200 backdrop:bg-slate-950/60 backdrop:backdrop-blur-sm animate-dialog-in`}
    >
      <div className="relative flex flex-col max-h-[calc(100vh-2rem)] rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden">
        {/* Cabecera con la cuadrícula de la portada */}
        <div className="relative px-6 sm:px-8 pt-7 pb-5 border-b border-slate-100 dark:border-white/5 overflow-hidden">
          <div
            aria-hidden
            className="absolute inset-0 text-slate-100 dark:text-white/5 mask-[linear-gradient(to_bottom,black,transparent)]"
            style={{
              backgroundImage:
                "linear-gradient(currentColor 1px, transparent 1px), linear-gradient(90deg, currentColor 1px, transparent 1px)",
              backgroundSize: "22px 22px",
            }}
          />
          <div className="relative flex items-start gap-4 pr-8">
            {icon && (
              <span className="shrink-0 w-11 h-11 rounded-2xl bg-slate-900 dark:bg-slate-800 ring-1 ring-white/10 text-cyan-400 flex items-center justify-center shadow-lg">
                {icon}
              </span>
            )}
            <div className="min-w-0">
              {eyebrow && (
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-700 dark:text-cyan-300 mb-1">
                  {eyebrow}
                </p>
              )}
              <h2 id={titleId} className="text-xl font-black tracking-tight text-slate-900 dark:text-white">
                {title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="absolute top-5 right-5 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-6 sm:px-8 py-6 overflow-y-auto">{children}</div>

        {footer && (
          <div className="px-6 sm:px-8 py-4 border-t border-slate-100 dark:border-white/5 bg-slate-50/60 dark:bg-black/20">
            {footer}
          </div>
        )}
      </div>
    </dialog>,
    document.body
  );
};

export default Modal;
