// Vista previa de la topología tal como se descargará (PNG o SVG), con selector
// de tema. La imagen no incluye llaves privadas ni Preshared Keys.
import { useMemo, useState } from "react";
import { Download, ImageDown } from "lucide-react";
import { Button } from "./ui";
import { ifaceOf } from "../lib/site";
import { buildTopologySvg, svgDataUrl } from "../lib/topology";
import { downloadPng, downloadSvg } from "../lib/exportImage";

const TopologyExport = ({ link, theme }) => {
  const [exportTheme, setExportTheme] = useState(theme);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const diagram = useMemo(() => buildTopologySvg(link, { theme: exportTheme }), [link, exportTheme]);
  const base = `topologia-${ifaceOf(link)}`;

  const exportPng = async () => {
    setBusy(true);
    setError("");
    try {
      await downloadPng(`${base}.png`, diagram);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-2xl border border-line">
        <img
          src={svgDataUrl(diagram.svg)}
          alt={`Topología del enlace ${ifaceOf(link)}`}
          className="block h-auto w-full"
          width={diagram.width}
          height={diagram.height}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-lg bg-raised/60 p-1" role="group" aria-label="Tema de la imagen">
          {[
            ["dark", "Oscura"],
            ["light", "Clara"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={exportTheme === id}
              onClick={() => setExportTheme(id)}
              className={`rounded-md px-3 py-1.5 text-xs font-bold transition ${
                exportTheme === id ? "bg-bg text-ink shadow-sm ring-1 ring-line" : "text-mute hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="ml-auto flex flex-wrap gap-2">
          <Button variant="primary" icon={<ImageDown size={14} />} onClick={exportPng} disabled={busy}>
            {busy ? "Generando…" : "Descargar PNG"}
          </Button>
          <Button icon={<Download size={14} />} onClick={() => downloadSvg(`${base}.svg`, diagram.svg)}>
            Descargar SVG
          </Button>
        </span>
      </div>
      {error && <p className="text-xs text-bad">{error}</p>}
    </div>
  );
};

export default TopologyExport;
