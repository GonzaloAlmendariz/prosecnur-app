/**
 * Desplazamiento dentro de un bloque: qué caja se desplaza y cuántas filas tiene.
 *
 * Un bloque crece con su contenido hasta su tope (`bloques.css`, `--tb-tope-cuerpo`); pasado ese tope se desplaza
 * una sola caja: la lista que acompaña a un dibujo (`[data-tb-lista]`: la leyenda de la dona, los valores del radar,
 * las áreas del mapa), para que el dibujo quede entero y a la vista, o, si no hay dibujo, el cuerpo. La caja que se
 * desplaza lo declara (`data-desplaza`, y `data-fin` al llegar al final): la hoja muestra con eso la barra de
 * desplazamiento y desvanece el borde inferior. En el lector recibe además el foco del teclado.
 *
 * Mide por layout: en el DOM de pruebas no hay geometría y nada se marca.
 */

import { useEffect, useState, type RefObject } from "react";
import type { TipoBloque } from "../modelo/tipos";

/** Filas que se cuentan cuando el contenido se desplaza. */
export const FILAS_QUE_SE_CUENTAN =
  ".tb-barras > .tb-barra, .tb-escala > li, .tb-cruce > li, .tb-agrupadas > li, .tb-dona-ley > li:not(.tb-dona-otras), .tb-radar-valores > li, .tb-mapa-numeros > li, .tb-tabla tbody > tr, .tb-calor > .tb-calor-fila";

/**
 * Las filas del bloque. Una lista que muestra solo sus primeras filas (las áreas del mapa, con "Otras (9)") declara su
 * total en `data-tb-filas`: contar sus filas visibles daba "2 áreas" al pie de un mapa de 11.
 */
export function contarFilas(el: HTMLElement): number {
  const declaradas = [...el.querySelectorAll<HTMLElement>("[data-tb-filas]")];
  const total = declaradas.reduce((s, l) => s + (Number(l.dataset.tbFilas) || 0), 0);
  const sueltas = [...el.querySelectorAll(FILAS_QUE_SE_CUENTAN)].filter((f) => !declaradas.some((l) => l.contains(f))).length;
  return total + sueltas;
}

/** Cómo se llaman las filas de cada tipo: singular y plural. */
const NOMBRE_DE_FILAS: Partial<Record<TipoBloque, readonly [string, string]>> = {
  barras: ["opción", "opciones"],
  ranking: ["opción", "opciones"],
  multiple: ["opción", "opciones"],
  dona: ["opción", "opciones"],
  escala: ["fila", "filas"],
  tabla: ["fila", "filas"],
  cruce: ["fila", "filas"],
  mapa_calor: ["fila", "filas"],
  radar: ["pregunta", "preguntas"],
  areas: ["área", "áreas"],
  mapa_cobertura: ["área", "áreas"],
  mapa_resultado: ["área", "áreas"],
};

/** "25 opciones": cuántas filas tiene un bloque cuyo contenido se desplaza, o `null` si el tipo no tiene filas. */
export function cuentaDeFilas(tipo: TipoBloque, filas: number): string | null {
  const nombre = NOMBRE_DE_FILAS[tipo];
  if (!nombre || filas < 1) return null;
  return `${filas} ${filas === 1 ? nombre[0] : nombre[1]}`;
}

export type Desplazamiento = { desplaza: boolean; filas: number };

const SIN_DESPLAZAMIENTO: Desplazamiento = { desplaza: false, filas: 0 };

function marcar(el: HTMLElement, rebasa: boolean, recorre: boolean, nombre: string): void {
  const fin = rebasa && el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
  if (rebasa) el.dataset.desplaza = "si";
  else delete el.dataset.desplaza;
  if (fin) el.dataset.fin = "si";
  else delete el.dataset.fin;
  // El cuerpo se nombra para el lector de pantalla; una lista ya trae su nombre.
  const lista = el.dataset.tbLista !== undefined;
  if (rebasa && recorre) {
    el.tabIndex = 0;
    if (!lista) {
      el.setAttribute("role", "group");
      el.setAttribute("aria-label", nombre);
    }
  } else {
    el.removeAttribute("tabindex");
    if (!lista) {
      el.removeAttribute("role");
      el.removeAttribute("aria-label");
    }
  }
}

/**
 * Mide el cuerpo y sus listas, marca la que se desplaza y dice si alguna lo hace y cuántas filas hay. Vuelve a medir
 * cuando cambia el tamaño de la caja o de lo que contiene, cuando cambia su contenido y al desplazarla.
 */
export function useDesplazamiento(caja: RefObject<HTMLDivElement | null>, activo: boolean, recorre: boolean, titulo: string): Desplazamiento {
  const [estado, setEstado] = useState<Desplazamiento>(SIN_DESPLAZAMIENTO);
  useEffect(() => {
    const el = caja.current;
    if (!activo || !el || typeof ResizeObserver === "undefined") return undefined;
    const nombre = `Contenido de ${titulo}`;
    let cuadro = 0;
    const escuchadas = new Set<HTMLElement>();
    const medir = () => {
      let desplaza = false;
      const listas = [...el.querySelectorAll<HTMLElement>("[data-tb-lista]")];
      for (const c of [el, ...listas]) {
        if (!escuchadas.has(c)) {
          escuchadas.add(c);
          c.addEventListener("scroll", medir, { passive: true });
          ro.observe(c);
        }
        const estilo = getComputedStyle(c).overflowY;
        const seDesplaza = /(auto|scroll)/.test(estilo);
        // Una lista que recorta sin desplazarse (la de áreas en el lienzo) también lo declara: se desvanece al pie.
        const rebasa = c.scrollHeight > c.clientHeight + 4 && (seDesplaza || (c !== el && estilo === "hidden"));
        marcar(c, rebasa, recorre && seDesplaza, nombre);
        // En el lienzo el cuerpo no se desplaza (crece entero): ahí nada se cuenta.
        desplaza = desplaza || (rebasa && seDesplaza);
      }
      const filas = desplaza ? contarFilas(el) : 0;
      setEstado((e) => (e.desplaza === desplaza && e.filas === filas ? e : { desplaza, filas }));
    };
    const pedir = () => {
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(medir);
    };
    const ro = new ResizeObserver(pedir);
    for (const hijo of el.children) ro.observe(hijo);
    // El contenido llega después que la caja (la espera, luego las cifras): se vuelve a medir cuando cambia.
    const mo = typeof MutationObserver === "undefined" ? null : new MutationObserver(pedir);
    mo?.observe(el, { childList: true, subtree: true });
    medir();
    return () => {
      cancelAnimationFrame(cuadro);
      ro.disconnect();
      mo?.disconnect();
      for (const c of escuchadas) c.removeEventListener("scroll", medir);
    };
  }, [caja, activo, recorre, titulo]);
  return estado;
}
