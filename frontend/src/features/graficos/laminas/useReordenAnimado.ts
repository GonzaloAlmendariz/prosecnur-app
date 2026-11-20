// Las filas de una lista que cambia de orden se deslizan a su lugar (ítem 3 de la oleada del inspector, 2026-11-08): cada
// fila viaja de donde estaba a donde la deja el orden nuevo, con transform (Web Animations; ninguna transición de
// layout) y con la duración y la curva de todo reordenamiento de Gráficos (arrastre/movimientoArrastre.ts). Con
// movimiento reducido, salta sin animar.
//
// La posición se mide con `getBoundingClientRect` contra la caja de la lista (más su desplazamiento propio), no con
// `offsetTop`: las filas de la Estructura tienen sangrías y viven en nodos que se pliegan, y así no cambia si la página
// o la lista se desplazan entre dos renders. Sólo se anima un reorden puro: si aparecen o desaparecen filas (plegar un
// nodo, buscar) las demás se corren solas y no se anima nada.
//
// Con `intersectar`, sí se anima lo que sigue a la vista cuando aparecen o desaparecen filas (desplegar un nodo).
//
// Solo se miden las filas que están en `orden`: las de un nodo que se está plegando siguen montadas mientras salen y no
// cuentan. `version` pide medir de nuevo sin que cambie el orden: la Estructura la sube cuando termina de plegar un nodo,
// y las filas de debajo suben deslizándose al hueco que dejó en vez de saltar.

import { useLayoutEffect, useRef, type MutableRefObject, type RefObject } from "react";
import { CURVA_ASENTAR, DURACION_ASENTAR_MS, movimientoReducido } from "../arrastre/movimientoArrastre";

type Opciones = {
  /** La caja que contiene las filas: las posiciones se miden contra ella. Sin ella, contra el documento. */
  referencia?: RefObject<HTMLElement | null>;
  /** La fila que acaba de aterrizar con el fantasma del arrastre: no se anima dos veces. Se lee y se vacía. */
  omitir?: MutableRefObject<string | null>;
  /** Cambiarla vuelve a medir y anima lo que se haya corrido aunque el orden sea el mismo. */
  version?: number;
  /**
   * Anima también cuando aparecen o desaparecen filas: las que estaban antes y siguen se deslizan a su sitio nuevo. La
   * Estructura lo usa al desplegar un nodo (las de debajo bajan mientras entran los hijos); no al buscar.
   */
  intersectar?: boolean;
};

function medir(items: Map<string, HTMLElement>, orden: ReadonlySet<string>, referencia: HTMLElement | null | undefined): Map<string, number> {
  const base = referencia ? referencia.getBoundingClientRect().top - referencia.scrollTop : 0;
  const m = new Map<string, number>();
  items.forEach((el, clave) => { if (orden.has(clave)) m.set(clave, el.getBoundingClientRect().top - base); });
  return m;
}

const mismasClaves = (a: Map<string, number>, b: Map<string, number>) => a.size === b.size && [...a.keys()].every((k) => b.has(k));

export function useReordenAnimado(items: MutableRefObject<Map<string, HTMLElement>>, orden: readonly string[], opciones: Opciones = {}): void {
  const antes = useRef(new Map<string, number>());
  const firma = orden.join("\u0001");
  const { referencia, omitir, version, intersectar = false } = opciones;
  useLayoutEffect(() => {
    const ahora = medir(items.current, new Set(firma.split("\u0001")), referencia?.current);
    const aterrizada = omitir?.current ?? null;
    if (omitir) omitir.current = null;
    if (!movimientoReducido() && (intersectar || mismasClaves(antes.current, ahora))) {
      items.current.forEach((el, clave) => {
        const desde = antes.current.get(clave);
        const hasta = ahora.get(clave);
        if (clave === aterrizada || desde === undefined || hasta === undefined || Math.abs(desde - hasta) < 0.5 || typeof el.animate !== "function") return;
        el.animate([{ transform: `translateY(${desde - hasta}px)` }, { transform: "translateY(0)" }], {
          duration: DURACION_ASENTAR_MS, easing: CURVA_ASENTAR,
        });
      });
    }
    antes.current = ahora;
  }, [firma, version, items, referencia, omitir, intersectar]);
}
