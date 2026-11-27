/**
 * Cifra principal de un gráfico de una pregunta (`aspecto.cifra_principal`, `modelo/estiloDeBloque.ts`): la opción más
 * frecuente del resultado que ya llegó, sin medida nueva. Si la más frecuente es residual ("Otros", "No sabe";
 * `opcionesResiduales.ts`), va la sustantiva más frecuente. Con el filtro del lector cambia con el resultado.
 *
 * No hay cifra principal cuando no hay porcentajes que leer: un resultado de conteos (base chica), una medida que no es
 * proporción, un resultado por grupos (cada barra es un grupo, no una opción) o ninguna sustantiva publicada.
 *
 * Puro: sin React.
 */

import { formatoPorcentaje } from "../modelo/formato";
import type { Celda, Resultado } from "../modelo/tipos";
import { filasConGrupos } from "./grupos";
import { esResidual } from "./opcionesResiduales";

export type CifraPrincipal = {
  /** La celda elegida, para su código y su rótulo. */
  celda: Celda;
  /** La cifra sin la unidad ("45.5"). */
  cifra: string;
  /** La unidad, que va más chica al lado ("%"). */
  unidad: string;
  /** El rótulo de la opción. */
  rotulo: string;
};

/** La opción sustantiva más frecuente del resultado; a igual valor, la primera de la lista. */
export function celdaPrincipal(r: Resultado, noSustantivas: ReadonlySet<string>): Celda | null {
  if (r.escala !== "proporcion") return null;
  if (r.celdas.some((c) => c.segmento_codigo !== null)) return null;
  let mayor: Celda | null = null;
  for (const c of filasConGrupos(r).opciones) {
    if (c.estado !== "publicable" || c.valor === null || esResidual(c, noSustantivas)) continue;
    if (mayor === null || c.valor > (mayor.valor ?? 0)) mayor = c;
  }
  return mayor;
}

/** La cifra principal lista para escribir, o `null` si el resultado no la tiene. */
export function cifraPrincipalDe(r: Resultado | null, noSustantivas: ReadonlySet<string>, decimales: number): CifraPrincipal | null {
  if (!r) return null;
  const celda = celdaPrincipal(r, noSustantivas);
  if (!celda) return null;
  const texto = formatoPorcentaje(celda.valor, decimales);
  const corte = texto.lastIndexOf("%");
  const cifra = (corte > 0 ? texto.slice(0, corte) : texto).trim();
  return { celda, cifra, unidad: corte > 0 ? "%" : "", rotulo: (celda.etiqueta ?? "").trim() || "Sin rótulo" };
}
