// Menú de pasos del asistente: vertical en escritorio, en fila en móvil. Un paso
// solo se puede abrir si los anteriores están completos (`maxReachable`).
import { Check, Lock } from "lucide-react";

const Stepper = ({ steps, current, maxReachable, onGo }) => (
  <nav aria-label="Pasos del asistente">
    <ol className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0">
      {steps.map((step, i) => {
        const done = i < maxReachable && i !== current;
        const active = i === current;
        const locked = i > maxReachable;
        return (
          <li key={step.id} className="relative shrink-0 lg:shrink">
            {/* Línea que une los pasos (solo escritorio) */}
            {i < steps.length - 1 && (
              <span
                aria-hidden
                className={`absolute left-[1.55rem] top-11 hidden h-[calc(100%-1.6rem)] w-px lg:block ${
                  i < maxReachable ? "bg-accent/50" : "bg-line"
                }`}
              />
            )}
            <button
              type="button"
              disabled={locked}
              onClick={() => onGo(i)}
              aria-current={active ? "step" : undefined}
              className={`flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition lg:items-start lg:px-3 lg:py-3 ${
                active
                  ? "bg-raised ring-1 ring-line"
                  : locked
                    ? "cursor-not-allowed opacity-45"
                    : "hover:bg-raised/60"
              }`}
            >
              <span
                className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold transition ${
                  active
                    ? "bg-accent text-accent-ink shadow-[0_0_20px_-4px_var(--accent)]"
                    : done
                      ? "bg-accent/20 text-accent-text"
                      : "border border-line bg-bg text-mute"
                }`}
              >
                {done ? <Check size={14} strokeWidth={3} /> : locked ? <Lock size={11} /> : i + 1}
              </span>
              {/* En móvil solo el paso activo muestra su título, para que quepan los 4 */}
              <span className={`min-w-0 ${active ? "" : "hidden lg:block"}`}>
                <span className={`block text-sm font-bold ${active ? "text-ink" : "text-ink/85"}`}>
                  {step.title}
                </span>
                <span className="hidden text-xs text-mute lg:block">{step.desc}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  </nav>
);

export default Stepper;
