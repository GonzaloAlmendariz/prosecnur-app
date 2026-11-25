/**
 * Lo que se está buscando en "Buscar ajuste" de la pestaña Formato. Mientras hay una búsqueda, cada sección que
 * coincide se muestra abierta (`SeccionDelInspector` lo lee) y las demás no se dibujan.
 */

import { createContext, useContext } from "react";

export const BusquedaDeAjuste = createContext("");

/** ¿Hay una búsqueda en curso? */
export function useBuscandoAjuste(): boolean {
  return useContext(BusquedaDeAjuste).trim() !== "";
}
