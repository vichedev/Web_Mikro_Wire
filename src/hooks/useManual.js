import { createContext, useContext } from "react";

// Abre el manual de usuario, opcionalmente en una sección:
//   const openManual = useManual();
//   openManual("lan");
// Devuelve null si no hay proveedor (el botón "ver en el manual" se oculta).
export const ManualContext = createContext(null);

export const useManual = () => useContext(ManualContext);
