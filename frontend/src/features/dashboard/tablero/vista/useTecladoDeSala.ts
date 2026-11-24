/**
 * Conecta el teclado de Presentar en la app a su tabla (`modelo/tecladoDeSala.ts`). Escucha antes que nadie (captura): lo
 * que la sala atiende no llega a nadie más y lo que no es suyo (un campo, un menú, la rejilla) sigue su camino.
 *
 * Esc cierra una cosa por vez, la última abierta. Con pantalla completa pide al navegador que le deje Esc; si sale de ella
 * por su cuenta, no se toma como un paso atrás. Con la pantalla en negro, cualquier tecla la devuelve y no hace nada más.
 */

import { useEffect, useRef } from "react";
import type { NivelDePresentar } from "../modelo/exploracion";
import { accionDeSala, conDigito, escenaDelNumero, escTermina, NUMERO_OLVIDADO_MS, type AccionDeSala } from "../modelo/tecladoDeSala";

export type OpcionesDeTeclado = {
  /** Lo vigente en el instante de la tecla. */
  ahora: () => {
    nivel: NivelDePresentar;
    negro: boolean;
    /** Algo abierto se queda con las teclas (la rejilla, el mapa, el menú, el buscador, la pregunta de guardar, "Más"). */
    capa: boolean;
    total: number;
  };
  quitarNegro: () => void;
  /** Cierra lo último abierto. `false` si no había nada. */
  cerrar: () => boolean;
  terminar: () => void;
  hacer: (a: Exclude<AccionDeSala, "nada" | "esc" | "digito" | "ir-a-la-escena">, objetivo: Element | null) => void;
  irA: (indice: number) => void;
};

const CONTROL = "button, a[href], summary, [role='button'], [role='option'], [role='tab'], [role='menuitem'], [role='menuitemradio'], [role='menuitemcheckbox'], [data-marca='si']";

const esCampo = (t: EventTarget | null): boolean => t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));

type ConBloqueoDeTeclado = Navigator & { keyboard?: { lock?: (teclas: string[]) => Promise<void> } };

export function useTecladoDeSala(opciones: OpcionesDeTeclado): void {
  const o = useRef(opciones);
  o.current = opciones;
  /** Cuándo se atendió la última Esc. */
  const ultimaEsc = useRef(-Infinity);
  useEffect(() => {
    let numero = "";
    let olvido = 0;
    const alTeclear = (e: KeyboardEvent) => {
      const a = o.current.ahora();
      const t = e.target instanceof Element ? e.target : null;
      if (a.negro) {
        if (["Shift", "Control", "Alt", "Meta"].includes(e.key)) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.key === "Escape") ultimaEsc.current = performance.now();
        o.current.quitarNegro();
        return;
      }
      if (e.defaultPrevented) return;
      // Dentro de un menú las teclas son suyas (también Esc, que cierra primero su lista).
      if (t?.closest(".tb-menu")) {
        if (e.key === "Escape") ultimaEsc.current = performance.now();
        return;
      }
      const accion = accionDeSala({ key: e.key, metaKey: e.metaKey, ctrlKey: e.ctrlKey, altKey: e.altKey, shiftKey: e.shiftKey, enCampo: esCampo(t), enControl: t?.closest(CONTROL) != null }, a.nivel, numero !== "");
      if (accion === null) return;
      if (accion === "esc") {
        e.preventDefault();
        e.stopPropagation();
        const ahora = performance.now();
        const desde = ahora - ultimaEsc.current;
        if (o.current.cerrar()) ultimaEsc.current = ahora;
        else if (escTermina(desde, e.repeat)) o.current.terminar();
        else ultimaEsc.current = ahora;
        return;
      }
      if (a.capa) {
        // La rejilla y el mapa se cierran con su propia tecla.
        if (accion !== "escenas" && accion !== "mapa" && accion !== "atajos") return;
      }
      e.preventDefault();
      e.stopPropagation();
      if (accion === "digito") {
        numero = conDigito(numero, e.key);
        window.clearTimeout(olvido);
        olvido = window.setTimeout(() => (numero = ""), NUMERO_OLVIDADO_MS);
        return;
      }
      if (accion === "ir-a-la-escena") {
        const i = escenaDelNumero(numero, a.total);
        numero = "";
        if (i !== null) o.current.irA(i);
        return;
      }
      numero = "";
      if (accion !== "nada") o.current.hacer(accion, t);
    };
    const alCambiarPantalla = () => {
      ultimaEsc.current = performance.now();
      if (document.fullscreenElement) void (navigator as ConBloqueoDeTeclado).keyboard?.lock?.(["Escape"]).catch(() => undefined);
    };
    window.addEventListener("keydown", alTeclear, true);
    document.addEventListener("fullscreenchange", alCambiarPantalla);
    return () => {
      window.clearTimeout(olvido);
      window.removeEventListener("keydown", alTeclear, true);
      document.removeEventListener("fullscreenchange", alCambiarPantalla);
    };
  }, []);
}
