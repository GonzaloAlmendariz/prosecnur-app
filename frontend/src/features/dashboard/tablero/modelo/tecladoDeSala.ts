/**
 * Teclado de Presentar en la app, con sus niveles (`docs/qa/diseno-grafico-en-foco-2026-11-24.md`, sección 5): qué hace cada
 * tecla en el guion, en la escena con cambios, con un gráfico en foco y con dos a la vista. El tablero publicado no tiene
 * niveles y sigue con `tecladoDePresentacion.ts`.
 *
 * - Adelante (derecha, Av Pág, Espacio), fuera del guion, vuelve al guion: con un mando a distancia, dos pulsaciones llegan
 *   a la escena siguiente desde cualquier profundidad y sin perder nada.
 * - Atrás (izquierda, Re Pág, Retroceso), fuera del guion, deshace un paso.
 * - Esc: cierra lo que haya encima, después deshace un paso y, en el guion, termina, salvo que acabe de atenderse otra Esc o
 *   sea la repetición de una tecla sostenida (`escTermina`).
 *
 * Archivo puro: lo prueba `tecladoDeSala.test.ts`.
 */

import type { NivelDePresentar } from "./exploracion";

export type AccionDeSala =
  | "escena-siguiente"
  | "escena-anterior"
  | "primera"
  | "ultima"
  | "ir-a-la-escena"
  | "digito"
  | "volver-al-guion"
  | "paso-atras"
  | "rehacer"
  | "retomar"
  | "foco"
  | "escena-completa"
  | "total"
  | "grafico-siguiente"
  | "grafico-anterior"
  | "esc"
  | "negro"
  | "preguntar"
  | "escenas"
  | "mapa"
  | "automatica"
  | "expositor"
  | "atajos"
  | "pantalla-completa"
  /** La tecla es de la presentación y aquí no hace nada (no la usa el navegador). */
  | "nada";

export type TeclaDeSala = {
  key: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  /** El foco está en un campo de texto o una lista: solo Esc es de la presentación. */
  enCampo?: boolean;
  /** El foco está en un botón u opción: Intro y Espacio son suyos. */
  enControl?: boolean;
};

const ADELANTE = new Set(["ArrowRight", "PageDown", " "]);
const ATRAS = new Set(["ArrowLeft", "PageUp", "Backspace"]);

/** La acción de una tecla, o `null` si no es de la presentación. `hayNumero`: se escribió un número de escena. */
export function accionDeSala(t: TeclaDeSala, nivel: NivelDePresentar, hayNumero: boolean): AccionDeSala | null {
  if (t.enCampo && t.key !== "Escape") return null;
  const enGuion = nivel === "guion";
  if ((t.metaKey || t.ctrlKey) && !t.altKey && (t.key === "z" || t.key === "Z")) return t.shiftKey ? "rehacer" : enGuion ? "retomar" : "paso-atras";
  if (t.metaKey || t.ctrlKey || t.altKey) return null;
  // Un número recién escrito es de la presentación aunque el foco esté en un botón.
  if (t.key === "Enter" && hayNumero) return "ir-a-la-escena";
  if (t.enControl && (t.key === "Enter" || t.key === " ")) return null;
  if (t.key === "Escape") return "esc";
  if (ADELANTE.has(t.key)) return enGuion ? "escena-siguiente" : "volver-al-guion";
  if (ATRAS.has(t.key)) return enGuion ? "escena-anterior" : "paso-atras";
  if (t.key === "ArrowDown") return enGuion ? "escena-siguiente" : nivel === "foco" ? "grafico-siguiente" : "nada";
  if (t.key === "ArrowUp") return enGuion ? "escena-anterior" : nivel === "foco" ? "grafico-anterior" : "nada";
  if (t.key === "Enter") return enGuion ? "escena-siguiente" : "nada";
  if (/^[0-9]$/.test(t.key)) return "digito";
  if (t.key === "Home") return enGuion ? "primera" : "nada";
  if (t.key === "End") return enGuion ? "ultima" : "nada";
  switch (t.key) {
    case "/":
      return "preguntar";
    case "?":
      return "atajos";
    default:
  }
  switch (t.key.toLocaleLowerCase("es")) {
    case "z":
      return nivel === "foco" || nivel === "dos" ? "escena-completa" : "foco";
    case "v":
      return enGuion ? "nada" : "volver-al-guion";
    case "r":
      return enGuion ? "retomar" : "nada";
    case "t":
      return "total";
    case "p":
      return "preguntar";
    case "g":
      return "escenas";
    case "m":
      return nivel === "guion" || nivel === "escena" ? "mapa" : "nada";
    case "a":
      return enGuion ? "automatica" : "nada";
    case "b":
      return "negro";
    case "f":
      return "pantalla-completa";
    case "n":
      return "expositor";
    default:
      return null;
  }
}

/** Lo que tarda en olvidarse una Esc ya atendida: dentro de este tiempo otra no termina la presentación. */
export const ESC_ATENDIDA_MS = 700;

/** ¿Una Esc en el guion, sin nada encima, termina la presentación? */
export const escTermina = (desdeLaUltima: number, esRepeticion: boolean): boolean => !esRepeticion && desdeLaUltima > ESC_ATENDIDA_MS;

/** Pausa tras la cual un número a medio escribir se olvida. */
export const NUMERO_OLVIDADO_MS = 2500;

/** El número que se va escribiendo (hasta dos cifras: 12 lleva a la escena 12). */
export const conDigito = (escrito: string, digito: string): string => `${escrito}${digito}`.slice(-2);

/** La escena (desde 0) que pide un número escrito, o `null` si no existe. */
export function escenaDelNumero(escrito: string, total: number): number | null {
  const n = Number(escrito);
  return escrito !== "" && Number.isInteger(n) && n >= 1 && n <= total ? n - 1 : null;
}
