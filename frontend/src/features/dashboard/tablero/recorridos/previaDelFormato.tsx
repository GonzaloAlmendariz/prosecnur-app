/**
 * Vista previa del formato en el armado: mientras el puntero pasa (o el foco del teclado está) sobre un estilo o una
 * paleta de la galería, el escenario se dibuja con él sin guardarlo. Al salir de la galería vuelve el guardado; un
 * clic o la tecla Espacio lo guardan (`PanelDelFormato`).
 *
 * El cambio de la vista previa se dibuja con un fundido corto (`conTransicion`), salvo con movimiento reducido o en un
 * navegador sin transiciones de vista.
 */

import { createContext, useContext } from "react";
import { flushSync } from "react-dom";

import { formaDe, type FormaRecorrido } from "../modelo/formasDeRecorrido";
import { paletaDe } from "../modelo/paletasDeRecorrido";
import type { EstiloRecorrido, PaletaRecorrido, Recorrido } from "../modelo/tipos";

/** Lo que se mira sin guardar: una forma, un estilo o una paleta (lo que no se nombra queda como está guardado). */
export type PreviaDeFormato = { forma?: FormaRecorrido; estilo?: EstiloRecorrido; paleta?: PaletaRecorrido } | null;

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
  if (!previa) return recorrido;
  const estilo = previa.estilo ?? recorrido.estilo;
  const paleta = previa.paleta ?? paletaDe(recorrido);
  const forma = previa.forma ?? formaDe(recorrido);
  if (estilo === recorrido.estilo && paleta === paletaDe(recorrido) && forma === formaDe(recorrido)) return recorrido;
  return { ...recorrido, estilo, paleta, forma };
}

/** Dos vistas previas iguales (para no redibujar cuando el puntero vuelve a la misma ficha). */
export const mismaPrevia = (a: PreviaDeFormato, b: PreviaDeFormato): boolean =>
  (a?.forma ?? null) === (b?.forma ?? null) && (a?.estilo ?? null) === (b?.estilo ?? null) && (a?.paleta ?? null) === (b?.paleta ?? null);

/**
 * ¿El puntero salió de la galería de verdad? Mientras dura una transición de vista, el documento entero toma el puntero
 * y la ficha que se mira recibe una salida hacia `<html>`: no es una salida, y tomarla como tal haría volver la vista
 * previa a lo guardado con otro fundido, y así sin fin.
 */
export const salioDeVerdad = (e: { nativeEvent: { relatedTarget: EventTarget | null } }): boolean =>
  // El evento nativo: el de React pone la ventana como destino de toda salida fuera de su raíz.
  e.nativeEvent.relatedTarget !== document.documentElement;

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
