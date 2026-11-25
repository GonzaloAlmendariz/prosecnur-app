/**
 * Casos que ve el lector arriba de la página (QA E1, hallazgo 7).
 *
 * El contador de la cabecera dice los casos del estudio y no cambia con el
 * filtro; el bloque de casos de la página sí. Para que no se lean como la
 * misma cifra, la cabecera los nombra "en el estudio" y, con un filtro activo,
 * suma los casos del filtro solo si la página ya los trae: el resultado de un
 * bloque de conteo que responde al filtro, sin filtro fijo propio, cuyo corte
 * es exactamente el del lector. Elegir esa celda es leer, no calcular: el
 * navegador no suma ni filtra nada.
 *
 * Archivo puro: sin React.
 */

import type { CargaDeBloque, FiltroActivo } from "../../modelo/contratoVista";
import { formatoCasos } from "../../modelo/formato";
import type { Filtro, Pagina } from "../../modelo/tipos";
import { enLaBase } from "../nombreDeLaBase";

const clave = (fs: readonly Filtro[]) =>
  fs
    .map((f) => `${f.variable}=${f.codigo}`)
    .sort()
    .join("+");

/** Casos del filtro activo según el resultado de la página, o `null` si ningún bloque los trae. */
export function casosDelFiltro(
  pagina: Pagina | null,
  cargas: Readonly<Record<string, CargaDeBloque>>,
  filtro: FiltroActivo,
): number | null {
  if (!pagina || !filtro.length) return null;
  const buscada = clave(filtro);
  for (const b of pagina.bloques) {
    const c = b.consulta;
    if (!c || c.medida !== "conteo" || !c.cortes || c.filtro || pagina.filtro) continue;
    const carga = cargas[b.id];
    if (carga?.estado !== "listo" || !carga.resultado) continue;
    const r = carga.resultado;
    if (r.medida !== "conteo" || clave(r.corte) !== buscada) continue;
    const celda = r.celdas[0];
    if (celda && celda.estado === "publicable" && celda.valor !== null) return celda.valor;
  }
  return null;
}

/**
 * Casos del estudio según el resultado de la página, para el visor publicado (que no recibe la fuente): el de
 * un bloque de conteo sin filtro propio cuyo corte está vacío. Con un filtro activo la página no lo trae y
 * devuelve `null`; quien lo muestra conserva el último leído.
 */
export function casosDelEstudioEnLaPagina(pagina: Pagina | null, cargas: Readonly<Record<string, CargaDeBloque>>): number | null {
  if (!pagina || pagina.filtro) return null;
  for (const b of pagina.bloques) {
    const c = b.consulta;
    if (!c || c.medida !== "conteo" || c.filtro || c.base_datos) continue;
    const carga = cargas[b.id];
    if (carga?.estado !== "listo" || !carga.resultado) continue;
    const r = carga.resultado;
    if (r.medida !== "conteo" || r.corte.length) continue;
    const celda = r.celdas[0];
    if (celda && celda.estado === "publicable" && celda.valor !== null) return celda.valor;
  }
  return null;
}

/** "1,283 casos en el estudio" y, con un filtro que la página trae, ", 597 casos con el filtro". */
export function textoDeCasosDelLector(estudio: number, conFiltro: number | null, base: string | null = null): string {
  const total = `${formatoCasos(estudio)} ${base ? enLaBase(base) : "en el estudio"}`;
  return conFiltro === null ? total : `${total}, ${formatoCasos(conFiltro)} con el filtro`;
}
