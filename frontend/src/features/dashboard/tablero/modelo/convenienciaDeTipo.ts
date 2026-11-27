/**
 * Qué tipo de gráfico conviene a una pregunta por lo que se sabe de ella antes de pedir cifras: cuántas opciones tiene
 * y si es la pregunta territorial. Devuelve los tipos, en orden de preferencia, y una frase corta que dice por qué.
 * `null` cuando el tipo de partida (`compatibles.tipoDePartida`) ya es el que conviene: entonces no hay nada que decir.
 *
 * No decide qué tipos sirven ni cuáles caben: eso es de `compatibles.ts` y `capacidadDeTipos.ts`. Quien lo usa
 * (`editor/galeria/modeloGaleria.ts`) descarta los que no se pueden elegir.
 *
 * Archivo puro.
 */

import type { PerfilDePregunta } from "./compatibles";
import type { TipoBloque } from "./tipos";

export type Conveniencia = { tipos: TipoBloque[]; razon: string };

/** Desde cuántas opciones unas barras dejan de leerse de un vistazo (el mismo corte que ordena de mayor a menor). */
export const MUCHAS_OPCIONES = 8;

export function convenienciaDeTipo(perfil: PerfilDePregunta, opciones: number | null | undefined): Conveniencia | null {
  if (perfil.preguntas !== 1 || perfil.tipo !== "unica") return null;
  if (perfil.esTerritorial) return { tipos: ["mapa_cobertura"], razon: "Es la pregunta territorial: se puede ver en el mapa." };
  if (opciones === null || opciones === undefined) return null;
  if (opciones === 2) return { tipos: ["dona", "cifra"], razon: "Con 2 opciones se lee mejor en dona o en cifra." };
  if (opciones > MUCHAS_OPCIONES) return { tipos: ["ranking"], razon: `Con ${opciones} opciones, el ranking muestra las primeras.` };
  return null;
}
