/**
 * Vista previa del formato en el armado: mientras el puntero pasa (o el foco del teclado está) sobre un estilo de la
 * galería, el escenario y el guion se dibujan con él sin guardarlo. Al salir de la galería vuelve el guardado; un
 * clic o la tecla Espacio lo guardan (`PanelDelFormato`).
 *
 * El cambio de la vista previa se dibuja con un fundido corto (`conTransicion`), salvo con movimiento reducido o en un
 * navegador sin transiciones de vista.
 */

import { createContext, useContext } from "react";
import { flushSync } from "react-dom";

import type { EstiloRecorrido, Recorrido } from "../modelo/tipos";

export type PreviaDeFormato = { estilo: EstiloRecorrido } | null;

export type ControlDePrevia = {
  previa: PreviaDeFormato;
  poner: (previa: PreviaDeFormato) => void;
};

const SIN_PREVIA: ControlDePrevia = { previa: null, poner: () => {} };

export const ContextoDePrevia = createContext<ControlDePrevia>(SIN_PREVIA);

export function usePreviaDelFormato(): ControlDePrevia {
  return useContext(ContextoDePrevia);
}

/** El recorrido como lo dibuja el armado: con la vista previa encima, si hay una distinta de lo guardado. */
export function conPrevia(recorrido: Recorrido, previa: PreviaDeFormato): Recorrido {
  if (!previa || previa.estilo === recorrido.estilo) return recorrido;
  return { ...recorrido, estilo: previa.estilo };
}

type DocumentoConTransicion = Document & { startViewTransition?: (cambio: () => void) => unknown };

/** Aplica `cambio` con un fundido de la vista; sin movimiento o sin soporte, de inmediato. */
export function conTransicion(cambio: () => void, movimientoReducido: boolean): void {
  const doc = document as DocumentoConTransicion;
  if (movimientoReducido || typeof doc.startViewTransition !== "function") {
    cambio();
    return;
  }
  doc.startViewTransition(() => flushSync(cambio));
}
