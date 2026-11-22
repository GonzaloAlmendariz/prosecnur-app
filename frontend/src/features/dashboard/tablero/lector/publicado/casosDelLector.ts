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
import type { Filtro, Pagina } from "../../modelo/tipos";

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
