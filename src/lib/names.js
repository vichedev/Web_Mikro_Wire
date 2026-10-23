// Nombres seguros para RouterOS y para los archivos descargados.

// "Oficina Quito ñ" -> "Oficina Quito n": los acentos se transliteran en vez
// de perderse, para que el nombre siga siendo reconocible.
const deaccent = (name) =>
  (name || "").normalize("NFD").replace(/[̀-ͯ]/g, "");

// RouterOS acepta nombres con más símbolos, pero los espacios y las comillas
// rompen el pegado en terminal. Nos quedamos con un subconjunto seguro.
export const safeRouterName = (name, max = 32) =>
  deaccent(name)
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9_.-]/g, "")
    .slice(0, max);

// Nombre de la interfaz WireGuard, igual en todas las sedes del enlace:
// "Quito GYE" -> "wg-Quito-GYE". Si ya empieza por "wg" no se duplica.
export const deriveIfaceName = (linkName) => {
  const base = safeRouterName(linkName, 29);
  if (!base) return "wg-s2s";
  return /^wg/i.test(base) ? base : `wg-${base}`;
};
