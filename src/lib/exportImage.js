// Descarga de la topología como imagen. Solo navegador (usa DOM y canvas).
import { svgDataUrl } from "./topology";

export function downloadBlob(fileName, blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = fileName;
  a.click();
  // Se libera después para no cortar la descarga en navegadores lentos.
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export const downloadSvg = (fileName, svg) =>
  downloadBlob(fileName, new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));

// Rasteriza el SVG a PNG (por defecto al doble de resolución, para que se vea
// nítido al ampliar o imprimir).
export function svgToPngBlob({ svg, width, height }, scale = 2) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = width * scale;
      canvas.height = height * scale;
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo crear el PNG."))), "image/png");
    };
    img.onerror = () => reject(new Error("No se pudo dibujar la topología."));
    img.src = svgDataUrl(svg);
  });
}

export async function downloadPng(fileName, diagram, scale = 2) {
  downloadBlob(fileName, await svgToPngBlob(diagram, scale));
}
