import { useCallback, useEffect, useRef, useState } from "react";

// El script y el .conf contienen llaves privadas. Al copiarlas quedan en el
// portapapeles del sistema, que en Windows guarda historial (Win+V) y puede
// sincronizarse con la nube. Las borramos solas al minuto, como hace un gestor
// de contraseñas.
const CLEAR_AFTER_MS = 60_000;

export function useSecretClipboard() {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const timers = useRef([]);

  const cancelTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  useEffect(() => cancelTimers, []);

  const copy = useCallback(async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setFailed(false);
      cancelTimers();
      timers.current = [
        setTimeout(() => setCopied(false), 2000),
        setTimeout(() => {
          // Si el usuario está en otra ventana el navegador rechaza la
          // escritura; se reintenta al volver el foco a la pestaña.
          navigator.clipboard.writeText("").catch(() => {
            const retry = () => {
              navigator.clipboard.writeText("").catch(() => {});
              window.removeEventListener("focus", retry);
            };
            window.addEventListener("focus", retry);
          });
        }, CLEAR_AFTER_MS),
      ];
    } catch {
      setFailed(true);
    }
  }, []);

  return { copied, failed, copy, clearAfterSeconds: CLEAR_AFTER_MS / 1000 };
}
