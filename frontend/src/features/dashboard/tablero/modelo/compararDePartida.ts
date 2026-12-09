/**
 * "Comparar con el total" de partida (decisión de Gonzalo, 2026-12-09): las cifras nuevas lo traen encendido. Con un
 * filtro puesto, lo que el lector busca en una cifra es cuánto se aparta el grupo del estudio ("20.4 % del total",
 * "-3.8 frente al total"); apagado, nadie lo veía si el analista no lo encendía en cada cifra. Los bloques ya armados
 * no cambian: esto solo rige al crear la consulta. Los demás tipos siguen apagados.
 */

import type { Consulta, TipoBloque } from "./tipos";

const COMPARAN_DE_PARTIDA: ReadonlySet<TipoBloque> = new Set<TipoBloque>(["cifra", "fila_cifras"]);

/** ¿El tipo nace comparando con el total? */
export const comparaDePartida = (tipo: TipoBloque): boolean => COMPARAN_DE_PARTIDA.has(tipo);

/** La consulta recién creada de un bloque, con la comparación de partida de su tipo. */
export function conCompararDePartida<C extends Consulta | null>(tipo: TipoBloque, consulta: C): C {
  return consulta && comparaDePartida(tipo) && !consulta.comparar_total ? { ...consulta, comparar_total: true } : consulta;
}
