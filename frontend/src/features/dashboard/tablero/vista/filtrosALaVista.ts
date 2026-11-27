/**
 * Lo que la franja cerrada del panel de filtros muestra (`PanelFiltros.tsx`): cada filtro activo con la opción elegida
 * ("Nivel 9") y el rótulo de su pregunta para el lector de pantalla y el puntero. Puro, sin DOM.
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

/** Alto que le cabe al panel abierto: desde su borde de arriba hasta el fondo de lo visible, con un margen. */
export function altoDelPanel(arriba: number, fondoVisible: number, margen = 12, minimo = 160): number {
  return Math.max(minimo, Math.floor(fondoVisible - arriba - margen));
}
