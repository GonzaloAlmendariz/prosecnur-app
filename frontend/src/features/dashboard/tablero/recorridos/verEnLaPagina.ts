/**
 * "Ver en la página" desde el encuadre de una escena en Armar (auditoría del editor, K2; sección Dirección): abre
 * Diseño en la página del encuadre con el bloque seleccionado, a la vista y con un latido. El bloque es el elegido en
 * el escenario si es de la página; si no, el principal; si no, el primero encendido.
 *
 * La dirección es la de siempre (`pestana` y `foco`); la selección y la llegada se piden antes de navegar para que
 * Diseño abra ya con el bloque elegido (`editor/guion/llegadaAlBloque.ts`).
 */

import { useSeleccionStore } from "../estado/useSeleccionStore";
import type { Pagina } from "../modelo/tipos";
import { direccionDelBloque, pedirLlegada } from "../editor/guion/llegadaAlBloque";

/** El bloque que se abre en Diseño, o `null` si ninguno de los candidatos está en la página. */
export function bloqueParaVer(pagina: Pick<Pagina, "bloques">, candidatos: readonly (string | null | undefined)[]): string | null {
  const enPagina = new Set(pagina.bloques.map((b) => b.id));
  return candidatos.find((id): id is string => typeof id === "string" && enPagina.has(id)) ?? null;
}

export function verEnLaPagina(navigate: (a: string) => void, pagina: string, bloque: string): void {
  useSeleccionStore.getState().recordarPagina(pagina);
  useSeleccionStore.getState().seleccionar(bloque);
  pedirLlegada(bloque);
  navigate(direccionDelBloque(pagina, bloque));
}
