/**
 * Tema del tablero (plan, etapa E5; prototipo `16-temas` y `22-v18-lec-hab-detalle-oscuro`).
 * El tema vive en el documento (`tema.modo`) y se aplica igual en la Vista previa, en el
 * lienzo y en el visor publicado: quien monta la superficie pone `data-tb-tema` en su
 * contenedor y `tema.css` cambia los colores de la casa dentro de él. Los bloques no
 * saben del tema: leen sus variables de siempre.
 *
 * Puro y sin la app.
 */

import { atributosDeFormato } from "../../modelo/atributosDeFormato";
import type { Tablero } from "../../modelo/tipos";

export type ModoDeTema = "claro" | "oscuro";

export const MODOS_DE_TEMA: readonly (readonly [ModoDeTema, string])[] = [
  ["claro", "Claro"],
  ["oscuro", "Oscuro"],
];

/** Modo del tema; cualquier otro valor o ninguno es claro. */
export function modoDelTema(tema: Tablero["tema"]): ModoDeTema {
  return tema.modo === "oscuro" ? "oscuro" : "claro";
}

/** `tema` con otro modo. Conserva el resto de las claves del tema. */
export function conModoDeTema(tema: Tablero["tema"], modo: ModoDeTema): Tablero["tema"] {
  return { ...tema, modo };
}

/** Atributo que activa el tema en el contenedor de la superficie. */
export function atributosDeTema(tema: Tablero["tema"]): Record<string, string> {
  return { "data-tb-tema": modoDelTema(tema), ...atributosDeFormato(tema) };
}
