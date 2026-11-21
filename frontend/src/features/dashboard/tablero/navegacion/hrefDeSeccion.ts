/**
 * Dirección de una sección del tablero nuevo (QA de E1, hallazgo 6). Al cambiar de
 * sección se descartan los params que solo valen en la de partida: `vista=previa` y
 * `filtro=` son de Diseño, y `foco` nombra un bloque de una página. Volver a Diseño
 * abre la última página que se vio (`pestana`), que el cambio de sección había
 * descartado. Puro: lo prueba `hrefDeSeccion.test.ts`.
 */

import { conFiltroTablero, conNivel, conVistaPreviaTablero } from "../../../../lib/navegacion/direccion";

export function hrefDeSeccion(href: string, seccion: string, ultimaPagina: string | null): string {
  const corte = href.indexOf("?");
  const ruta = corte < 0 ? href : href.slice(0, corte);
  let search = corte < 0 ? "" : href.slice(corte);
  search = conVistaPreviaTablero(search, false);
  search = conFiltroTablero(search, []);
  search = conNivel(search, "foco", null);
  if (seccion === "diseno" && ultimaPagina) search = conNivel(search, "pestana", ultimaPagina);
  return `${ruta}${search}`;
}
