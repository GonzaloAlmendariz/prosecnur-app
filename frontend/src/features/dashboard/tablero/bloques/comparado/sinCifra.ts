/**
 * ¿Un gráfico comparado entero va sin cifra? Un resultado con partes trae arriba `base: null` y `celdas: []` por
 * contrato (cada parte trae su base y sus celdas): la situación se decide sobre las partes. Devuelve el resultado con
 * el que se dice la causa (la primera parte, con su base real), o `null` si hay algo que dibujar. Sin partes, como
 * siempre: sin cifra y sin base. Archivo puro.
 */

import type { Resultado } from "../../modelo/tipos";
import { situacionDelResultado } from "../causas";

export function resultadoSinCifra(r: Resultado | null): Resultado | null {
  if (!r) return null;
  if (r.partes.length) return r.partes.every((p) => situacionDelResultado(p.resultado) === "sin_cifra") ? r.partes[0].resultado : null;
  return situacionDelResultado(r) === "sin_cifra" && r.base === null ? r : null;
}
