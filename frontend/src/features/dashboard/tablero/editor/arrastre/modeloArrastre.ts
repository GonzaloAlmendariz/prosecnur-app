/**
 * Arrastre de una pregunta de la biblioteca (atajo de los botones "Añadir", "Elegir" y "Cambiar"): qué destino
 * la recibe y si la acepta. Puro, sin React ni la librería de arrastre.
 *
 * Los destinos son el lienzo (crea el bloque de la pregunta, como el botón de la biblioteca) y las casillas de
 * roles del inspector (Pregunta, Comparar por, Filtro), que la aceptan solo si su desplegable la ofrece sin causa.
 */

import type { OpcionDePregunta } from "../controles/modeloSelector";

/** Lo que declara una casilla que recibe preguntas: las mismas opciones y la misma acción de su desplegable. */
export type SoltarEnCasilla = {
  opciones: readonly OpcionDePregunta[];
  alSoltar: (variable: string) => void;
};

export type DestinoDeArrastre = { tipo: "lienzo" } | { tipo: "casilla"; soltar: SoltarEnCasilla };

/** ¿La casilla acepta la pregunta? Solo si su desplegable la ofrece y no la apaga con una causa. */
export function casillaAcepta(soltar: Pick<SoltarEnCasilla, "opciones">, variable: string): boolean {
  const opcion = soltar.opciones.find((o) => o.valor === variable);
  return opcion !== undefined && !opcion.causa;
}

/** Lo que pasa al soltar: nada, el bloque nuevo en el lienzo o la acción de la casilla. */
export function alSoltarPregunta(destino: DestinoDeArrastre | null | undefined, variable: string, enElLienzo: (variable: string) => void): "nada" | "lienzo" | "casilla" {
  if (!destino) return "nada";
  if (destino.tipo === "lienzo") {
    enElLienzo(variable);
    return "lienzo";
  }
  if (!casillaAcepta(destino.soltar, variable)) return "nada";
  destino.soltar.alSoltar(variable);
  return "casilla";
}
