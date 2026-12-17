/**
 * Tema del tablero (plan, etapa E5; prototipo `16-temas` y `22-v18-lec-hab-detalle-oscuro`).
 * El tema vive en el documento (`tema.modo`) y se aplica igual en la Vista previa, en el
 * lienzo y en el visor publicado: quien monta la superficie pone `data-tb-tema` en su
 * contenedor y `tema.css` cambia los colores de la casa dentro de él. Los bloques no
 * saben del tema: leen sus variables de siempre.
 *
 * Puro y sin la app.
 */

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

/**
 * Formato y paleta del tablero (`tema.formato`, `tema.paleta`): el id de una entrada del catálogo de formatos, o
 * ausente para el de la casa. Un id que no es texto, o vacío, no cuenta. El CSS de cada formato cuelga de
 * `[data-tb-formato]` y `[data-tb-paleta]`; aquí solo se lee el id, sin el catálogo (el visor publicado lo importa).
 */
function idDeTema(valor: Tablero["tema"][string]): string | null {
  return typeof valor === "string" && valor.trim() !== "" ? valor : null;
}

export function formatoDelTema(tema: Tablero["tema"]): string | null {
  return idDeTema(tema.formato);
}

export function paletaDelTema(tema: Tablero["tema"]): string | null {
  return idDeTema(tema.paleta);
}

export type AtributosDeTema = { "data-tb-tema": ModoDeTema; "data-tb-formato"?: string; "data-tb-paleta"?: string };

/** Atributos que activan el tema en el contenedor de la superficie: modo y, si los hay, formato y paleta. */
export function atributosDeTema(tema: Tablero["tema"]): AtributosDeTema {
  const formato = formatoDelTema(tema);
  const paleta = paletaDelTema(tema);
  return {
    "data-tb-tema": modoDelTema(tema),
    ...(formato ? { "data-tb-formato": formato } : {}),
    ...(paleta ? { "data-tb-paleta": paleta } : {}),
  };
}
