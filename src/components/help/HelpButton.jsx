// Botón "?" junto a un campo: abre un modal con la explicación del concepto.
import { useState } from "react";
import { ArrowRight, BookOpen, CircleHelp } from "lucide-react";
import Modal from "../Modal";
import { HelpContent } from "./HelpContent";
import { HELP_TOPICS } from "../../lib/helpTopics";
import { useManual } from "../../hooks/useManual";

const HelpButton = ({ topic, label = "¿Qué es?" }) => {
  const [open, setOpen] = useState(false);
  const openManual = useManual();
  const meta = HELP_TOPICS[topic];

  return (
    <>
      <button
        type="button"
        // Dentro de un <label>: sin esto el clic también enfocaría el input.
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
        aria-label={`Ayuda: ${meta.title}`}
        className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-700 dark:text-cyan-300 px-1.5 py-0.5 rounded-md hover:bg-cyan-500/10 transition-colors"
      >
        <CircleHelp size={14} />
        {label}
      </button>

      {open && (
        <Modal
          title={meta.title}
          eyebrow={meta.eyebrow}
          icon={<CircleHelp size={20} />}
          onClose={() => setOpen(false)}
          footer={
            <div className="flex items-center justify-between gap-3 flex-wrap">
              {openManual ? (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    openManual(topic);
                  }}
                  className="flex items-center gap-2 text-sm font-semibold text-cyan-700 dark:text-cyan-300 hover:underline"
                >
                  <BookOpen size={15} /> Ver en el manual completo
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-sm font-bold shadow-md shadow-cyan-500/20 transition-colors"
              >
                Entendido <ArrowRight size={15} />
              </button>
            </div>
          }
        >
          <HelpContent topic={topic} />
        </Modal>
      )}
    </>
  );
};

export default HelpButton;
