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
 * Solo vale un conteo de casos: sin preguntas ni ítems (un conteo de una
 * pregunta cuenta a los que la respondieron) y de la base de la página (otra
 * base nunca presta su número). Revisión metodológica del 2026-11-24, M6.
 *
 * Archivo puro: sin React.
 */

import type { CargaDeBloque, FiltroActivo } from "../../modelo/contratoVista";
import { formatoCasos } from "../../modelo/formato";
import type { Bloque, Filtro, Pagina, Resultado } from "../../modelo/tipos";
import { paresDelCorte } from "../../modelo/filtroConVarias";
import { enLaBase } from "./nombreDeLaBase";

// Un corte del motor con varias opciones trae `codigos`: se compara opción por opción.
const clave = (fs: readonly Filtro[]) =>
  paresDelCorte(fs)
    .map((f) => `${f.variable}=${f.codigo}`)
    .sort()
    .join("+");

/**
 * ¿El bloque es el conteo de casos de la página? Sin preguntas ni ítems, sin filtro fijo y de la base de la página
 * (sin base propia o con la misma que la página declara).
 */
export function esConteoDeCasos(b: Bloque, pagina: Pick<Pagina, "base_datos">): boolean {
  const c = b.consulta;
  if (!c || c.medida !== "conteo" || c.variables.length !== 0 || c.items.length !== 0 || c.filtro) return false;
  return !c.base_datos || c.base_datos === pagina.base_datos;
}

/**
 * Los casos de un resultado de conteo de casos: la celda publicada o, en modo aviso, 0 si el motor dice que no hay
 * ningún caso (sin celda y con el aviso `sin_casos`, como `casos_por_estado` del paquete). `null` si no se publica.
 */
export function casosDelConteo(r: Resultado): number | null {
  if (r.medida !== "conteo") return null;
  const celda = r.celdas[0];
  if (!celda) return r.avisos.some((a) => a.codigo === "sin_casos") ? 0 : null;
  return celda.estado === "publicable" && celda.valor !== null ? celda.valor : null;
}

/** ¿El corte del resultado es exactamente el filtro pedido? Si el motor quitó uno (no aplica a la base), no lo es. */
export const corteEsElFiltro = (r: Pick<Resultado, "corte">, filtro: FiltroActivo): boolean => clave(r.corte) === clave(filtro);

/** Casos del filtro activo según el resultado de la página, o `null` si ningún bloque los trae. */
export function casosDelFiltro(
  pagina: Pagina | null,
  cargas: Readonly<Record<string, CargaDeBloque>>,
  filtro: FiltroActivo,
): number | null {
  if (!pagina || !filtro.length || pagina.filtro) return null;
  for (const b of pagina.bloques) {
    if (!b.consulta?.cortes || !esConteoDeCasos(b, pagina)) continue;
    const carga = cargas[b.id];
    if (carga?.estado !== "listo" || !carga.resultado) continue;
    const r = carga.resultado;
    if (!corteEsElFiltro(r, filtro) || r.avisos.some((a) => a.codigo === "filtro_no_aplica")) continue;
    const casos = casosDelConteo(r);
    if (casos !== null) return casos;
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
    if (!esConteoDeCasos(b, pagina) || b.consulta?.base_datos) continue;
    const carga = cargas[b.id];
    if (carga?.estado !== "listo" || !carga.resultado) continue;
    const r = carga.resultado;
    if (r.corte.length) continue;
    const celda = r.celdas[0];
    if (r.medida === "conteo" && celda && celda.estado === "publicable" && celda.valor !== null) return celda.valor;
  }
  return null;
}

/**
 * Casos del estudio en la cabecera de la app con la definición del paquete (`.tablero_paquete_casos_de_base`): sin
 * ponderar y con peso mayor que 0 (`casos.con_peso` de la fuente). `cuentan` cuenta también las filas de peso 0 y
 * daría otra cifra bajo el mismo rótulo (revisión metodológica del 2026-11-24, M5).
 */
export function casosDelEstudioEnLaFuente(casos: { cuentan: number; con_peso: number }): number {
  return Number.isFinite(casos.con_peso) ? casos.con_peso : casos.cuentan;
}

/** Lo leído de los casos con el filtro: mientras se busca, `cargando`; después, los casos o `null` sin cifra. */
export type CasosConFiltro = { estado: "sin_filtro" } | { estado: "cargando" } | { estado: "listo"; casos: number | null };

/**
 * Texto de la cabecera, el mismo en la app y en el tablero publicado: "1,283 casos en el estudio", con el filtro
 * ", 222 casos con el filtro" (0 si el estado no tiene ningún caso) y, si no hay cifra del filtro (no aplica a la base
 * de la página, se protege o no llegó), el filtro en palabras sin cifra ("Filtro: Distrito, Ate (Vitarte)"): el total
 * del estudio ya no es lo que el lector mira.
 */
export function textoDeCasosEnLaCabecera(estudio: number, filtro: CasosConFiltro, base: string | null, filtroEnPalabras: readonly string[]): string {
  if (filtro.estado === "sin_filtro" || filtro.estado === "cargando") return textoDeCasosDelLector(estudio, null, base);
  if (filtro.casos !== null) return textoDeCasosDelLector(estudio, filtro.casos, base);
  return `${filtroEnPalabras.length > 1 ? "Filtros" : "Filtro"}: ${filtroEnPalabras.join("; ")}`;
}

/** "1,283 casos en el estudio" y, con un filtro que la página trae, ", 597 casos con el filtro". */
export function textoDeCasosDelLector(estudio: number, conFiltro: number | null, base: string | null = null): string {
  const total = `${formatoCasos(estudio)} ${base ? enLaBase(base) : "en el estudio"}`;
  return conFiltro === null ? total : `${total}, ${formatoCasos(conFiltro)} con el filtro`;
}
