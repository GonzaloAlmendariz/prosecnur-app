/**
 * Lo que Colores por lista dice y pinta sin React: el color con que se dibuja cada muestra según la vista elegida y
 * la frase del alcance.
 *
 * Puro: lo prueba `presentacion.test.ts`.
 */

import { listasDelAlcance, opcionesEnRampa, SECUENCIA, type AlcanceDeColor, type ColorDeDatos, type ListaParaColor } from "../../modelo/paletas";
import { simular, type Degradado, type VistaDeColor } from "./colorimetria";

/** Con qué se pinta un color en la pantalla: su token en la vista normal, y el hex simulado en las otras. */
export function pintura(c: ColorDeDatos | string, vista: VistaDeColor): string {
  if (typeof c === "string") return simular(c, vista);
  return vista === "normal" ? `var(${c.token})` : simular(c.hex.slice(0, 7), vista);
}

/** El hex con que se mide un color en la vista elegida (para la tinta del texto encima). */
export function hexEnVista(c: ColorDeDatos | string, vista: VistaDeColor): string {
  return simular(typeof c === "string" ? c : c.hex.slice(0, 7), vista);
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/**
 * Frase del alcance con el número de listas a las que se aplica una paleta; el diálogo solo muestra la abierta.
 * `null` con el alcance "Esta lista".
 */
export function textoDelAlcance<L extends ListaParaColor>(listas: readonly L[], elegida: L, alcance: AlcanceDeColor): string | null {
  if (alcance === "lista") return null;
  const n = listasDelAlcance(listas, elegida, alcance).length;
  const clase = elegida.escala ? plural(n, "escala", "escalas") : plural(n, "lista sin orden", "listas sin orden");
  if (alcance === "tablero") return `Se aplica a ${clase}`;
  const k = opcionesEnRampa(elegida).length;
  return `Se aplica a ${clase} de ${elegida.escala ? plural(k, "punto", "puntos") : plural(k, "opción", "opciones")}`;
}

/** El degradado de partida de una lista: de su primer color al último y, con un número impar de puntos, por el del medio. */
export function degradadoDePartida(colores: readonly ColorDeDatos[]): Degradado {
  const hex = colores.map((c) => c.hex.slice(0, 7));
  const k = hex.length;
  return { desde: hex[0] ?? SECUENCIA[0].hex, medio: k > 2 && k % 2 === 1 ? hex[Math.floor(k / 2)] : null, hasta: hex[k - 1] ?? SECUENCIA[SECUENCIA.length - 1].hex };
}
