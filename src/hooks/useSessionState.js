import { useEffect, useState } from "react";

// Prefijo común para todas las claves de la sesión en localStorage.
// Usamos localStorage (no sessionStorage) para que la info sobreviva
// recargas y cierres de pestaña, y solo se borre cuando el usuario
// decida "Terminar Sesión".
const PREFIX = "wgsession:";

export function usePersistentState(key, initialValue) {
  const storageKey = PREFIX + key;

  // initialValue puede ser una función (como en useState) para no generar
  // llaves en cada render cuando ya hay un valor guardado.
  const resolveInitial = () =>
    typeof initialValue === "function" ? initialValue() : initialValue;

  const [state, setState] = useState(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw !== null ? JSON.parse(raw) : resolveInitial();
    } catch {
      return resolveInitial();
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // Si falla (modo privado, cuota llena, etc.) la app sigue funcionando.
    }
  }, [storageKey, state]);

  return [state, setState];
}

// Borra toda la sesión guardada. Quien la llame debería recargar la página
// para reiniciar también el estado en memoria de los componentes.
export function clearSession() {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIX))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignorar
  }
}
