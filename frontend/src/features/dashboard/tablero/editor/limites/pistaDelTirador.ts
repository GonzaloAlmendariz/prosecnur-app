/**
 * La pista del tirador junto a la medida del bloque ("La dona necesita más espacio.  3 × 6"). La medida la dibuja el
 * bloque (`BloqueEditable`, `.tablero-celda-medida`); la frase entra delante de ella por la hoja `pista.css`, con una
 * variable que se escribe en la celda mientras dura el gesto y se borra al terminar. Así la pista no pide otra pieza
 * en el lienzo.
 */

import "./pista.css";

const VARIABLE = "--tablero-pista-de-tamano";
const MARCA = "pistaDeTamano";

function celdaDe(id: string): HTMLElement | null {
  if (typeof document === "undefined") return null;
  const selector = `.tablero-celda[data-bloque="${typeof CSS !== "undefined" ? CSS.escape(id) : id}"]`;
  return document.querySelector<HTMLElement>(selector);
}

/** Escribe la pista del bloque, o la borra con `null`. */
export function mostrarPista(id: string, pista: string | null): void {
  const celda = celdaDe(id);
  if (!celda) return;
  if (pista) {
    // Una cadena de CSS: entre comillas y con sus escapes.
    celda.style.setProperty(VARIABLE, JSON.stringify(pista));
    celda.dataset[MARCA] = "";
  } else {
    celda.style.removeProperty(VARIABLE);
    delete celda.dataset[MARCA];
  }
}

/** Lo que se escribió en la celda, para las pruebas. */
export function pistaEscrita(id: string): string | null {
  const valor = celdaDe(id)?.style.getPropertyValue(VARIABLE) ?? "";
  return valor ? (JSON.parse(valor) as string) : null;
}
