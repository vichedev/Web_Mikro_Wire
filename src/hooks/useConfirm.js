import { createContext, useContext } from "react";

// Sustituye a window.confirm: devuelve una promesa que se resuelve a true o
// false según lo que elija el usuario en el modal.
//
//   const confirm = useConfirm();
//   if (await confirm({ title: "¿Eliminar?", tone: "danger" })) { ... }
export const ConfirmContext = createContext(null);

export function useConfirm() {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error("useConfirm necesita un <ConfirmProvider> por encima.");
  return confirm;
}
