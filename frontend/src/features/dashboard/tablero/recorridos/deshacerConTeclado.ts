/**
 * Cmd o Ctrl Z deshace y Mayús Cmd o Ctrl Z (o Ctrl Y en Windows) rehace mientras la vista de armado está abierta,
 * con el historial del tablero, como el botón "Deshacer" de la barra y como en Datos y Diseño. En un campo de texto
 * el atajo es del campo (deshace lo escrito); un diálogo o un menú abiertos encima atienden su propio teclado.
 *
 * `teclaDeDeshacer` es pura y la prueba `deshacerConTeclado.test.ts`.
 */

import { useEffect } from "react";

import { conModificador, esMac } from "../../../../lib/teclado";
import { escribeTexto } from "../editor/atajos";
import { useTableroStore } from "../estado/useTableroStore";

export type TeclaDeDeshacer = { key: string; shiftKey: boolean; metaKey: boolean; ctrlKey: boolean; altKey: boolean; isComposing?: boolean; defaultPrevented?: boolean };

/** Qué pide la tecla: deshacer, rehacer o nada (`enCampo`: el foco escribe texto; `encima`: hay un diálogo arriba). */
export function teclaDeDeshacer(e: TeclaDeDeshacer, contexto: { enCampo: boolean; encima: boolean; mac: boolean }): "deshacer" | "rehacer" | null {
  if (e.defaultPrevented || e.isComposing || e.altKey || contexto.enCampo || contexto.encima) return null;
  if (!conModificador(e, contexto.mac)) return null;
  const tecla = e.key.toLowerCase();
  if (tecla === "z") return e.shiftKey ? "rehacer" : "deshacer";
  if (tecla === "y" && !contexto.mac && !e.shiftKey) return "rehacer";
  return null;
}

/** Escucha el atajo en el documento mientras `activo`. */
export function useDeshacerConTeclado(activo = true): void {
  useEffect(() => {
    if (!activo) return undefined;
    const alTeclear = (e: KeyboardEvent) => {
      const objetivo = e.target instanceof Element ? e.target : null;
      const accion = teclaDeDeshacer(e, {
        enCampo: escribeTexto(objetivo),
        encima: objetivo?.closest('[aria-modal="true"], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]') != null,
        mac: esMac(),
      });
      if (!accion) return;
      e.preventDefault();
      if (accion === "rehacer") useTableroStore.getState().rehacer();
      else useTableroStore.getState().deshacer();
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [activo]);
}
