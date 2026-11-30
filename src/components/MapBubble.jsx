// Burbuja flotante en la esquina: no ocupa sitio en la página. Al abrirla
// muestra el mapa en vivo, donde se pueden añadir y eliminar routers, y
// descargar la topología como imagen.
import { useEffect, useState } from "react";
import { Download, ImageDown, Plus, Waypoints, X } from "lucide-react";
import Stage from "./Stage";
import { Button } from "./ui";
import { ifaceOf, siteIssues, transitNetOf } from "../lib/site";
import { buildTopologySvg } from "../lib/topology";
import { downloadPng, downloadSvg } from "../lib/exportImage";

const MapBubble = ({ link, theme, selectedId, onSelect, onAdd, onRemove }) => {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const problems = link.sites.some((s) => siteIssues(link, s).length > 0);
  const base = `topologia-${ifaceOf(link)}`;

  // Esc cierra el mapa.
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const exportPng = async () => {
    setBusy(true);
    setError("");
    try {
      await downloadPng(`${base}.png`, buildTopologySvg(link, { theme }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      {open && (
        <div
          role="dialog"
          aria-label="Mapa del enlace"
          className="panel panel-solid rise max-h-[calc(100vh-7.5rem)] w-[min(23rem,calc(100vw-2.5rem))] overflow-y-auto p-4 shadow-2xl"
        >
          <div className="mb-3 flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-sm font-bold text-ink">
                <Waypoints size={15} className="text-accent-text" /> Mapa del enlace
              </p>
              <p className="truncate font-mono text-[11px] text-mute">
                {ifaceOf(link)} · {transitNetOf(link) || "—"} · {link.sites.length} routers
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Cerrar mapa"
              className="rounded-md p-1.5 text-mute transition hover:bg-raised hover:text-ink"
            >
              <X size={16} />
            </button>
          </div>

          <Stage link={link} selectedId={selectedId} onSelect={onSelect} onRemove={onRemove} />

          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button variant="primary" className="col-span-2" icon={<Plus size={14} />} onClick={onAdd}>
              Añadir router
            </Button>
            <Button icon={<ImageDown size={14} />} onClick={exportPng} disabled={busy}>
              {busy ? "Generando…" : "Descargar PNG"}
            </Button>
            <Button
              icon={<Download size={14} />}
              onClick={() => downloadSvg(`${base}.svg`, buildTopologySvg(link, { theme }).svg)}
            >
              Descargar SVG
            </Button>
          </div>
          {error && <p className="mt-2 text-xs text-bad">{error}</p>}
          <p className="mt-2.5 text-[11px] leading-snug text-mute">
            La imagen guarda la topología tal como está ahora. No incluye llaves privadas ni PSK.
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={open ? "Cerrar mapa" : "Abrir mapa de routers"}
        title={open ? "Cerrar mapa" : "Mapa del enlace"}
        className="relative flex h-14 w-14 items-center justify-center rounded-full bg-accent text-accent-ink shadow-[0_10px_30px_-8px_var(--accent)] transition hover:scale-105"
      >
        {!open && <span className="absolute inset-0 -z-10 rounded-full bg-accent/40 motion-safe:animate-ping" />}
        {open ? <X size={22} /> : <Waypoints size={24} />}
        {!open && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1 font-mono text-[10px] font-bold text-bg ring-2 ring-bg">
            {link.sites.length}
          </span>
        )}
        {problems && !open && (
          <span className="absolute -bottom-0.5 -left-0.5 h-3.5 w-3.5 rounded-full bg-bad ring-2 ring-bg" />
        )}
      </button>
    </div>
  );
};

export default MapBubble;
