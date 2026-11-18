// Las dos lecturas de Hallazgos: "Por regla" (la cola de reglas con la tabla de
// casos de cada una, la de siempre) y "Por caso" (cada caso con las reglas que
// lo marcan, por familia). Vive en la dirección como `por=caso`, un parámetro
// propio de la pestaña como `familia` en Reglas, fuera de los cinco niveles:
// la lectura por regla es la de siempre y no se escribe. Cambiar de pestaña lo
// descarta (`searchDePestana`).

export const PARAM_POR = "por";

export type VistaDeHallazgos = "regla" | "caso";

export function vistaDeLaDireccion(extra: Readonly<Record<string, string>> | undefined): VistaDeHallazgos {
  return extra?.[PARAM_POR] === "caso" ? "caso" : "regla";
}

/** El `search` con la lectura pedida; la de siempre no se escribe. */
export function searchConVista(search: string, vista: VistaDeHallazgos): string {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  if (vista === "caso") params.set(PARAM_POR, "caso");
  else params.delete(PARAM_POR);
  const query = params.toString();
  return query ? `?${query}` : "";
}
