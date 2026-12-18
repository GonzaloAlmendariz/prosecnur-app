/**
 * Los filtros activos como se nombran fuera de la barra (fichas de la cabecera, `envoltura/FichasDeFiltros.tsx`): cada
 * uno con la opción elegida ("Nivel 9") y el rótulo de su pregunta. Puro, sin DOM.
 */

import type { FiltroActivo } from "../modelo/contratoVista";
import type { FiltroDeLaBarra } from "./BarraFiltros";

export type FiltroALaVista = { variable: string; rotulo: string; valor: string };

/** Los filtros activos en el orden en que se eligieron. Una categoría que no está entre las declaradas muestra su código. */
export function filtrosALaVista(filtros: readonly FiltroDeLaBarra[], activo: FiltroActivo, rotulos: ReadonlyMap<string, { corto: string }>): FiltroALaVista[] {
  return activo.map((a) => {
    const filtro = filtros.find((f) => f.variable === a.variable);
    const categoria = filtro?.categorias.find((c) => c.codigo === a.codigo);
    return { variable: a.variable, rotulo: rotulos.get(a.variable)?.corto ?? filtro?.rotulo ?? a.variable, valor: categoria?.etiqueta ?? a.codigo };
  });
}
