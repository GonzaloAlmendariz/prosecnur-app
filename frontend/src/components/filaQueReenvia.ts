import type { MouseEvent } from "react";

import "./fila-que-reenvia.css";

/**
 * La fila entera es la acción (19 nov 2026, pedido de Gonzalo sobre Control › Equipo: "todo el bloque debería ser
 * clickeable en lugar de solo el borde del nombre"). Las tablas de Monitoreo eligen o abren una fila con el botón de
 * su primera celda (`th[scope="row"] > button`), pero la fila entera cambia de fondo al pasar el puntero y solo el
 * nombre respondía al clic. El `tbody` marcado con `data-filas-reenvian` reenvía el clic de cualquier punto de la
 * fila a ese botón; el botón sigue siendo el único control (teclado, nombre accesible, `aria-pressed`), así que no
 * hay dos acciones para lo mismo. El aspecto (cursor, hover de fila, foco en la fila, botón sin caja propia) vive en
 * `fila-que-reenvia.css`.
 */

/** Controles que atienden su propio clic: la fila no lo repite. */
const CONTROLES = "button, a, input, select, textarea, label, summary, [role='button']";

/** El botón que decide por la fila: el de su celda de encabezado. */
const BOTON_DE_LA_FILA = ':scope > th[scope="row"] > button';

/**
 * ¿El clic en la fila abre el caso? No cuando cae en un control (el botón ya lo atiende: abriría y cerraría en el
 * mismo clic) ni cuando termina una selección de texto dentro de la fila.
 */
export function clicDeFilaAbre({ objetivo, fila, seleccion }: { objetivo: EventTarget | null; fila: Element; seleccion: Selection | null }): boolean {
  if (objetivo instanceof Element) {
    const control = objetivo.closest(CONTROLES);
    if (control && fila.contains(control)) return false;
  }
  if (seleccion && !seleccion.isCollapsed && seleccion.toString().trim() !== "") {
    const nodo = seleccion.anchorNode;
    if (nodo && fila.contains(nodo)) return false;
  }
  return true;
}

/** `onClick` del `tbody`: el clic en cualquier punto de una fila llega al botón de esa fila. */
export function alClicDeFilaQueReenvia(event: MouseEvent<HTMLTableSectionElement>): void {
  if (event.button !== 0 || !(event.target instanceof Element)) return;
  const fila = event.target.closest("tr");
  if (!fila || !event.currentTarget.contains(fila)) return;
  if (!clicDeFilaAbre({ objetivo: event.target, fila, seleccion: window.getSelection() })) return;
  fila.querySelector<HTMLButtonElement>(BOTON_DE_LA_FILA)?.click();
}
