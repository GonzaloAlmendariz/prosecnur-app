/**
 * Los bloques que dibujan las miniaturas del panel de tipos: el bloque seleccionado visto con cada tipo
 * (`compatibles.adaptarAlTipo`, lo mismo que hace el cambio de tipo), y qué cifras pide cada uno.
 *
 * Varios tipos piden las mismas cifras (barras, dona, ranking y tabla dibujan la misma distribución): se piden una
 * vez. Las que ya tiene el bloque en el lienzo no se vuelven a pedir: van con su mismo id.
 *
 * Archivo puro: sin React.
 */

import { adaptarAlTipo } from "../../modelo/compatibles";
import { consultaCompleta } from "../../modelo/consultaIncompleta";
import type { Bloque, TipoBloque, TipoPregunta } from "../../modelo/tipos";

/**
 * Tipos cuya miniatura se dibuja con el bloque real y sus cifras. Los de territorio necesitan además los contornos
 * del mapa, que el panel no pide: llevan su pictograma.
 */
export const TIPOS_CON_MINIATURA_VIVA: ReadonlySet<TipoBloque> = new Set<TipoBloque>([
  "barras", "multiple", "ranking", "dona", "escala", "cifra", "hallazgo", "tabla", "cruce", "mapa_calor", "radar", "lineas", "dispersion",
]);

export type Candidato = {
  tipo: TipoBloque;
  /** El bloque con ese tipo, tal como quedaría. */
  bloque: Bloque;
  /** Id con que se piden sus cifras; `null` si no se piden (tipo sin miniatura viva o consulta sin completar). */
  pedido: string | null;
};

export function candidatosDe(bloque: Bloque, tipos: readonly TipoBloque[], pregunta: TipoPregunta | null): Candidato[] {
  const propia = JSON.stringify(bloque.consulta);
  const porConsulta = new Map<string, string>();
  return tipos.map((tipo) => {
    const adaptado = tipo === bloque.tipo ? bloque : adaptarAlTipo(bloque, tipo, pregunta);
    if (!TIPOS_CON_MINIATURA_VIVA.has(tipo) || !adaptado.consulta || !consultaCompleta(adaptado)) return { tipo, bloque: adaptado, pedido: null };
    const firma = JSON.stringify(adaptado.consulta);
    let pedido = porConsulta.get(firma);
    if (!pedido) {
      pedido = firma === propia ? bloque.id : `${bloque.id}~${porConsulta.size + 1}`;
      porConsulta.set(firma, pedido);
    }
    return { tipo, bloque: adaptado, pedido };
  });
}

/** Los bloques que se piden al motor: uno por consulta distinta, con el id de su pedido. */
export function bloquesQueSePiden(candidatos: readonly Candidato[]): Bloque[] {
  const vistos = new Set<string>();
  const salida: Bloque[] = [];
  for (const c of candidatos) {
    if (!c.pedido || vistos.has(c.pedido)) continue;
    vistos.add(c.pedido);
    salida.push({ ...c.bloque, id: c.pedido });
  }
  return salida;
}
