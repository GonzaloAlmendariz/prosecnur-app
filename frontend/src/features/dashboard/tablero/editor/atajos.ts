/**
 * Atajos de teclado del lienzo de Diseño (prototipo aprobado, `editor.js`):
 *
 * - flechas: mueven la selección una columna o salta al vecino de arriba o abajo;
 * - Mayús y flechas: cambian el tamaño del bloque seleccionado;
 * - Supr o Retroceso: borran la selección;
 * - Cmd o Ctrl Z deshace, Mayús Cmd o Ctrl Z (y Ctrl Y) rehace;
 * - Cmd o Ctrl D duplica; Esc suelta la selección.
 *
 * El modificador sale de `lib/teclado` (Cmd en macOS, Ctrl en Windows). Con el foco
 * en un campo de texto, el teclado es del campo. En una pestaña o un menú, las flechas
 * son de ese control. Con el foco en otra zona (la biblioteca, el inspector, la barra
 * del módulo) solo deshacer y rehacer: Supr o una flecha ahí no tocan los bloques.
 *
 * `accionDeTecla` es pura y la prueba `atajos.test.ts`; `useAtajosDelLienzo` la
 * escucha en el documento mientras Diseño está abierto.
 */

import { useEffect, useRef, type RefObject } from "react";

import { conModificador } from "../../../../lib/teclado";

export type AccionDeTeclado =
  | { tipo: "mover"; dx: number; dy: number }
  | { tipo: "redimensionar"; dw: number; dh: number }
  | { tipo: "borrar" }
  | { tipo: "duplicar" }
  | { tipo: "deshacer" }
  | { tipo: "rehacer" }
  | { tipo: "soltar" };

export type TeclaDelLienzo = {
  key: string;
  shiftKey: boolean;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
};

export type ContextoDeTecla = {
  /** El foco está en un campo que escribe texto (input, textarea, select, contenteditable). */
  enCampo: boolean;
  /** El foco está en un control que usa las flechas (pestañas, menú, deslizador). */
  enControlConFlechas: boolean;
  /** Hay bloques seleccionados. */
  conSeleccion: boolean;
  /** El foco está fuera del lienzo y no en el cuerpo de la página (biblioteca, inspector, barra). */
  fueraDelLienzo: boolean;
  /** Hay un arrastre o un cambio de tamaño en curso: el teclado es suyo. */
  arrastrando: boolean;
  /** macOS (Cmd) o Windows (Ctrl). */
  mac: boolean;
};

const FLECHAS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

export function accionDeTecla(e: TeclaDelLienzo, c: ContextoDeTecla): AccionDeTeclado | null {
  if (c.arrastrando) return null;
  const mod = conModificador(e, c.mac);
  const tecla = e.key.toLowerCase();
  if (mod && !e.altKey && tecla === "z" && !c.enCampo) return e.shiftKey ? { tipo: "rehacer" } : { tipo: "deshacer" };
  if (mod && !e.altKey && tecla === "y" && !c.enCampo && !c.mac) return { tipo: "rehacer" };
  if (c.enCampo || c.fueraDelLienzo) return null;
  if (!c.conSeleccion) return null;
  if (e.key === "Escape") return { tipo: "soltar" };
  if (c.enControlConFlechas) return null;
  const flecha = FLECHAS[e.key];
  if (flecha && !mod && !e.altKey) {
    const [dx, dy] = flecha;
    return e.shiftKey ? { tipo: "redimensionar", dw: dx, dh: dy } : { tipo: "mover", dx, dy };
  }
  if ((e.key === "Delete" || e.key === "Backspace") && !mod) return { tipo: "borrar" };
  if (mod && !e.altKey && !e.shiftKey && tecla === "d") return { tipo: "duplicar" };
  return null;
}

/** ¿El elemento escribe texto? Un deslizador no: con el foco en él, Cmd o Ctrl Z deshace igual. */
export function escribeTexto(el: Element | null): boolean {
  if (!el) return false;
  return el.closest('input:not([type="range"]):not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable]:not([contenteditable="false"])') !== null;
}

/** ¿El elemento usa las flechas para lo suyo? */
export function usaFlechas(el: Element | null): boolean {
  if (!el) return false;
  return el.closest('[role="tab"], [role="tablist"], [role="menu"], [role="menuitem"], [role="radiogroup"], [role="slider"], input[type="range"]') !== null;
}

/**
 * Escucha el teclado en el documento y llama a `alAccion`. `activo` lo apaga (Vista
 * previa, otra sección). Lee el contexto en cada tecla, sin volver a suscribirse.
 */
export function useAtajosDelLienzo(
  activo: boolean,
  lienzo: RefObject<HTMLElement | null>,
  contexto: () => Omit<ContextoDeTecla, "enCampo" | "enControlConFlechas" | "fueraDelLienzo">,
  alAccion: (accion: AccionDeTeclado, e: KeyboardEvent) => void,
): void {
  const ref = useRef({ contexto, alAccion, lienzo });
  ref.current = { contexto, alAccion, lienzo };
  useEffect(() => {
    if (!activo) return undefined;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing) return;
      const objetivo = e.target instanceof Element ? e.target : null;
      // Un diálogo o un menú abiertos encima del lienzo atienden su propio teclado.
      if (objetivo?.closest('[role="dialog"], [role="alertdialog"]')) return;
      const accion = accionDeTecla(e, {
        ...ref.current.contexto(),
        enCampo: escribeTexto(objetivo),
        enControlConFlechas: usaFlechas(objetivo),
        fueraDelLienzo: objetivo !== null && objetivo !== document.body && !ref.current.lienzo.current?.contains(objetivo),
      });
      if (!accion) return;
      e.preventDefault();
      ref.current.alAccion(accion, e);
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [activo]);
}
