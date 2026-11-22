/**
 * Teclado de la presentación de un recorrido (prototipo aprobado, `recorridos.js`,
 * atajos de Presentar). La superficie publicada no usa `lib/teclado` (plan de
 * construcción, sección 9, contrato `teclado`): este helper puro traduce una tecla a
 * una acción y lo prueba `tecladoDePresentacion.test.ts`.
 *
 * Una tecla con Cmd o Ctrl no es de la presentación (deja pasar los atajos del sistema);
 * tampoco la que se escribe en un campo.
 */

export type AccionDePresentacion = "siguiente" | "anterior" | "primera" | "ultima" | "salir" | "pantalla_completa" | "expositor" | "automatica" | "atajos";

export type TeclaDePresentacion = {
  key: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  /** El foco está en un campo de texto. */
  enCampo?: boolean;
};

const ACCIONES: Readonly<Record<string, AccionDePresentacion>> = {
  ArrowRight: "siguiente",
  ArrowDown: "siguiente",
  PageDown: "siguiente",
  " ": "siguiente",
  Enter: "siguiente",
  ArrowLeft: "anterior",
  ArrowUp: "anterior",
  PageUp: "anterior",
  Backspace: "anterior",
  Home: "primera",
  End: "ultima",
  Escape: "salir",
  f: "pantalla_completa",
  F: "pantalla_completa",
  n: "expositor",
  N: "expositor",
  a: "automatica",
  A: "automatica",
  "?": "atajos",
};

export function accionDeTecla(t: TeclaDePresentacion): AccionDePresentacion | null {
  // "?" se escribe con Mayúsculas en casi todos los teclados: Mayúsculas no la anula.
  if (t.metaKey || t.ctrlKey || t.altKey) return null;
  if (t.enCampo && t.key !== "Escape") return null;
  return ACCIONES[t.key] ?? null;
}

/** Índice al que lleva la acción, dentro de `[0, total - 1]`; `null` si la acción no mueve. */
export function indiceTrasAccion(accion: AccionDePresentacion, indice: number, total: number): number | null {
  if (total <= 0) return null;
  switch (accion) {
    case "siguiente":
      return Math.min(total - 1, indice + 1);
    case "anterior":
      return Math.max(0, indice - 1);
    case "primera":
      return 0;
    case "ultima":
      return total - 1;
    default:
      return null;
  }
}

/** Construcción por partes: la parte que sigue a `hasta` entre las que tiene la lámina, o `null` si ya se ve entera. */
export function parteSiguiente(partes: readonly number[], hasta: number): number | null {
  return partes.find((n) => n > hasta) ?? null;
}

/** Partes que quedan por mostrar contando la que se ve (la reproducción automática reparte la duración entre ellas). */
export function partesPorMostrar(partes: readonly number[], hasta: number): number {
  return Math.max(1, partes.filter((n) => n > hasta).length + 1);
}

/** Segundos de una lámina en la reproducción automática: los suyos o 8 (prototipo). */
export const DURACION_DE_PARTIDA = 8;

/** Milisegundos hasta el siguiente paso en la reproducción automática. */
export function esperaAutomatica(duracion: number | null, partes: readonly number[], hasta: number): number {
  return ((duracion ?? DURACION_DE_PARTIDA) * 1000) / partesPorMostrar(partes, hasta);
}

/** "00:03": el reloj de la vista del expositor. */
export function reloj(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
