/**
 * Conecta el teclado de Presentar en la app a su tabla (`modelo/tecladoDeSala.ts`). Escucha antes que nadie (captura): lo
 * que la sala atiende no llega a nadie más y lo que no es suyo (un campo, un menú, la rejilla) sigue su camino.
 *
 * Esc cierra una cosa por vez, la última abierta. Con pantalla completa pide al navegador que le deje Esc; si sale de ella
 * por su cuenta, no se toma como un paso atrás. Con la pantalla en negro, cualquier tecla la devuelve y no hace nada más.
 *
 * Con un gráfico en foco o dos gráficos, Intro abre sus herramientas (el menú de esfera), salvo sobre un control que tiene
 * su propio Intro; el paso actual del hilo, que es donde queda el teclado al entrar a foco, no lo tiene.
 *
 * Sobre el gráfico en foco (prototipo de comparar, `Acciones.tecla`): con el foco en el gráfico o en una de sus marcas, las
 * flechas recorren sus marcas en el orden de lectura (el dato al señalar las acompaña) y Esc vuelve de la marca al gráfico.
 * C alterna comparar por la última pregunta usada; sin una anterior, abre las herramientas en "Comparar". Con las
 * herramientas abiertas, las teclas 1 a 9 son suyas (`esfera/MenuDeEsfera.tsx`): el número de una escena solo se escribe con
 * ellas cerradas.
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
  /** Intro con un gráfico en foco: abre sus herramientas. `false` si no se abrieron. */
  herramientas?: (objetivo: Element | null) => boolean;
  /** C con un gráfico en foco: compara por la última pregunta usada, o quita la comparación. */
  comparar?: () => void;
};

/** El gráfico a la vista que recibe el foco del teclado (`BloqueDeEscena`, `aLaVista`). */
const GRAFICO = ".tb-esc-vivo .tb-esc-capa:not(.is-saliendo) .tb-esc-bloque.is-enfocable[tabindex]";
const MARCA = '[data-marca="si"][tabindex]';

/** Las marcas del gráfico que se pueden señalar, en el orden de lectura (el del dibujo), sin las que no se ven. */
export function marcasDelGrafico(grafico: Element): HTMLElement[] {
  return [...grafico.querySelectorAll<HTMLElement>(MARCA)].filter((m) => {
    const r = m.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && !m.closest("[hidden], .tb-solo-lector");
  });
}

/** La marca siguiente (`+1`) o anterior (`-1`) a la que tiene el foco; desde el gráfico, la primera o la última. */
export function marcaVecina(marcas: readonly Element[], actual: Element | null, sentido: 1 | -1): number {
  if (!marcas.length) return -1;
  const i = actual ? marcas.indexOf(actual) : -1;
  if (i < 0) return sentido > 0 ? 0 : marcas.length - 1;
  return (i + sentido + marcas.length) % marcas.length;
}

/** El paso del hilo que se ve: pulsarlo no hace nada, así que Intro sobre él abre las herramientas. */
const PASO_ACTUAL = ".tb-esc-hilo-paso[aria-current]";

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
      // Dentro de un menú o de la esfera las teclas son suyas (también Esc, que cierra primero su lista).
      if (t?.closest(".tb-menu, .tb-esf")) {
        if (e.key === "Escape") ultimaEsc.current = performance.now();
        return;
      }
      // Sobre el gráfico en foco: las flechas recorren sus marcas y Esc vuelve de la marca al gráfico.
      const enFoco = a.nivel === "foco" || a.nivel === "dos";
      const grafico = enFoco && !a.capa && !e.metaKey && !e.ctrlKey && !e.altKey ? (t?.closest<HTMLElement>(GRAFICO) ?? null) : null;
      if (grafico && /^Arrow(Left|Right|Up|Down)$/.test(e.key)) {
        const marcas = marcasDelGrafico(grafico);
        const marca = t?.closest(MARCA) ?? null;
        const j = marcaVecina(marcas, marca, e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1);
        if (j >= 0) {
          e.preventDefault();
          e.stopPropagation();
          marcas[j].focus({ preventScroll: true });
          return;
        }
      }
      if (grafico && e.key === "Escape" && t !== grafico && t?.closest(MARCA)) {
        e.preventDefault();
        e.stopPropagation();
        ultimaEsc.current = performance.now();
        grafico.focus({ preventScroll: true });
        return;
      }
      if (enFoco && !a.capa && (e.key === "c" || e.key === "C") && !e.metaKey && !e.ctrlKey && !e.altKey && !esCampo(t) && o.current.comparar) {
        e.preventDefault();
        e.stopPropagation();
        numero = "";
        o.current.comparar();
        return;
      }
      const enControl = t?.closest(CONTROL) != null && !t?.closest(PASO_ACTUAL);
      if (e.key === "Enter" && !e.repeat && !a.capa && numero === "" && (a.nivel === "foco" || a.nivel === "dos") && !esCampo(t) && !enControl && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (o.current.herramientas?.(t)) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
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
