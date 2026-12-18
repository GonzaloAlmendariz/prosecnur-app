/**
 * Los caminos de una escena al tablero (integración sin fusión, 2026-12-17): "Explorar el tablero" (la Vista previa de
 * su página con su filtro, y la barra "Volver a la escena") y "Ver en Diseño" (su página con su bloque elegido). Los
 * usan el armado y la presentación de Recorridos y la puerta "Tablero" de su barra, así que se escriben una sola vez.
 */

import { PANEL_EXPOSITOR_RECORRIDO, PANEL_PRESENTAR_RECORRIDO } from "../../../../lib/navegacion/catalogos/dashboard";
import { conFiltroTablero, conNivel, conVistaPreviaTablero } from "../../../../lib/navegacion/direccion";
import { searchConPanel, searchSinPanel } from "../../../../lib/navegacion/paneles";
import { useRecorridosStore } from "../estado/useRecorridosStore";
import type { Paso, Recorrido, Tablero } from "../modelo/tipos";
import { filtroParaExplorar } from "../recorridos/explorar";
import { bloqueParaVer } from "../recorridos/verEnLaPagina";
import { paginaDeLaEscena } from "./paginasDelRecorrido";

export type OrigenDeLaExploracion = "editor" | "presentacion" | "lectura";

/**
 * Deja dicho a dónde se vuelve (la escena y, si se presentaba, la presentación) y devuelve la dirección de la Vista
 * previa con la página y el filtro de la escena.
 */
export function explorarDesdeLaEscena(
  t: Pick<Tablero, "paginas" | "cortes">,
  recorrido: Recorrido,
  indice: number,
  donde: { pathname: string; search: string },
  origen: OrigenDeLaExploracion,
  conExpositor = false,
): string | null {
  const p = recorrido.pasos[indice];
  if (!p) return null;
  let volver = conNivel(conNivel(donde.search, "pestana", recorrido.id), "foco", p.id);
  volver = searchSinPanel(searchSinPanel(volver, PANEL_PRESENTAR_RECORRIDO), PANEL_EXPOSITOR_RECORRIDO);
  if (origen === "presentacion") volver = searchConPanel(volver, conExpositor ? PANEL_EXPOSITOR_RECORRIDO : PANEL_PRESENTAR_RECORRIDO);
  useRecorridosStore.getState().explorar({ volverA: `${donde.pathname}${volver}`, indice });
  const destino = filtroParaExplorar(t, p);
  let q = conNivel(conNivel("", "seccion", "diseno"), "pestana", destino.pagina);
  q = conFiltroTablero(conVistaPreviaTablero(q, true), destino.filtro);
  return `${donde.pathname}${q}`;
}

/** La página de la escena y el bloque que se elige al verla en Diseño: el principal o el primero que encuadra. */
export function escenaEnElTablero(t: Pick<Tablero, "paginas">, p: Paso): { pagina: string; bloque: string | null } | null {
  const pagina = paginaDeLaEscena(t, p);
  if (!pagina) return null;
  const encuadre = p.escena?.encuadre;
  const candidatos = [encuadre?.principal, p.foco, ...(encuadre?.bloques.map((b) => b.bloque) ?? [])];
  return { pagina: pagina.id, bloque: bloqueParaVer(pagina, candidatos) };
}
