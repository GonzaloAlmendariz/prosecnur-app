/**
 * Barras en una celda del lienzo de Diseño. Las filas de la rejilla son fijas (E3): un bloque no crece con su contenido ni
 * se desplaza, y lo que no cabe quedaba recortado por la celda, con una fila partida a la mitad y sin aviso (verificación
 * final del 2026-11-25: "¿Cuál describe mejor su situación laboral actual?", 6 opciones, mostraba 4 a 1366 y a 1024).
 *
 * Como en la escena (`escenas/ajuste.ts`), las filas que no caben salen enteras, desde abajo, y el cuerpo dice cuántas y
 * cuáles ("y 2 más: No sabe, Prefiere no responder"), con la base del pie a la vista. La nota la escribe la hoja del lienzo
 * (`editor/lienzo.css`, `data-quedan` y `data-cuales`). No toca ninguna cifra: solo qué filas se ven.
 *
 * Mide por layout dentro del marco del bloque, que recorta: en el DOM de pruebas no hay geometría y nada se marca.
 */

import { useLayoutEffect, type RefObject } from "react";

/** Filas de la lista que pueden quedar fuera: las opciones y las de resumen (su separador sale con las de resumen). */
const FILAS = ":scope > .tb-barra";

/** El nombre de una fila: el texto de su rótulo, sin la base que pueda llevar al lado. */
function nombreDeFila(f: HTMLElement): string {
  const rotulo = f.querySelector<HTMLElement>(".tb-barra-rot");
  if (!rotulo) return "";
  return [...rotulo.childNodes]
    .filter((n) => n.nodeType === 3)
    .map((n) => n.textContent ?? "")
    .join("")
    .trim();
}

/**
 * Los nombres de las filas fuera, tal como van tras "y N más": enteros si caben en una línea del ancho del cuerpo; si no,
 * nada (la nota dice solo cuántas). Se mide con un texto oculto de la misma letra que la nota (`.tb-quedan-medida`).
 */
function cualesCaben(cuerpo: HTMLElement, quedan: number, nombres: readonly string[]): string {
  if (!nombres.length || nombres.some((n) => !n)) return "";
  const cuales = `: ${nombres.join(", ")}`;
  const medida = document.createElement("span");
  medida.className = "tb-quedan-medida";
  medida.setAttribute("aria-hidden", "true");
  medida.textContent = `y ${quedan} más${cuales}`;
  cuerpo.appendChild(medida);
  const estilo = getComputedStyle(cuerpo);
  const ancho = cuerpo.clientWidth - (Number.parseFloat(estilo.paddingLeft) || 0) - (Number.parseFloat(estilo.paddingRight) || 0);
  const cabe = medida.scrollWidth <= ancho + 1;
  medida.remove();
  return cabe ? cuales : "";
}

/** Borde de abajo de lo que el marco deja ver, en píxeles de pantalla. */
function fondoVisible(marco: HTMLElement): number {
  const r = marco.getBoundingClientRect();
  const k = r.height / (marco.offsetHeight || 1) || 1;
  return r.bottom - (Number.parseFloat(getComputedStyle(marco).borderBottomWidth) || 0) * k;
}

/**
 * Deja fuera, enteras y desde abajo, las filas de la lista que el marco del bloque recorta, y dice cuántas
 * (`data-quedan` en el cuerpo) y cuáles (`data-cuales`). Solo actúa si alguna fila queda cortada; entonces quita filas hasta
 * que la última visible, la nota y el pie entran en el marco. Al menos una fila queda. Devuelve cuántas salieron.
 */
export function dejarFueraEnLaCelda(lista: HTMLElement): number {
  const cuerpo = lista.closest<HTMLElement>(".tb-bloque-cuerpo");
  const marco = lista.closest<HTMLElement>(".tb-bloque");
  const filas = [...lista.querySelectorAll<HTMLElement>(FILAS)];
  const separador = lista.querySelector<HTMLElement>(":scope > .tb-barras-separador");
  for (const f of filas) f.removeAttribute("data-fuera");
  separador?.removeAttribute("data-fuera");
  cuerpo?.removeAttribute("data-quedan");
  cuerpo?.removeAttribute("data-cuales");
  if (!cuerpo || !marco || !filas.length || marco.offsetHeight <= 0) return 0;
  const fondo = fondoVisible(marco);
  const ultima = filas[filas.length - 1];
  if (ultima.getBoundingClientRect().bottom <= fondo + 1) return 0;
  const pie = marco.querySelector<HTMLElement>(":scope > .tb-bloque-pie");
  const entra = (): boolean => {
    const vistas = filas.filter((f) => f.dataset.fuera !== "si");
    const filaAbajo = Math.max(...vistas.map((f) => f.getBoundingClientRect().bottom));
    const cuerpoAbajo = cuerpo.getBoundingClientRect().bottom;
    const pieAbajo = pie ? pie.getBoundingClientRect().bottom : cuerpoAbajo;
    return filaAbajo <= fondo + 1 && pieAbajo <= fondo + 1;
  };
  let fuera = 0;
  for (let i = filas.length - 1; i > 0; i -= 1) {
    filas[i].dataset.fuera = "si";
    fuera += 1;
    cuerpo.dataset.quedan = String(fuera);
    if (entra()) break;
  }
  // Sin filas de resumen a la vista, su separador tampoco queda colgando bajo la última opción.
  if (separador) {
    const debajo = filas.filter((f) => separador.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_FOLLOWING);
    if (debajo.length && debajo.every((f) => f.dataset.fuera === "si")) separador.dataset.fuera = "si";
  }
  const cuales = cualesCaben(
    cuerpo,
    fuera,
    filas.filter((f) => f.dataset.fuera === "si").map(nombreDeFila),
  );
  if (cuales) cuerpo.dataset.cuales = cuales;
  return fuera;
}

/**
 * Vigila la lista en el lienzo: vuelve a decidir qué filas se ven cuando cambia el tamaño del marco o de la lista, y
 * cuando cambian sus filas. Fuera del lienzo (`activo` en falso) no marca nada.
 */
export function useBarrasEnLaCelda(lista: RefObject<HTMLElement | null>, activo: boolean): void {
  useLayoutEffect(() => {
    const el = lista.current;
    if (!el) return undefined;
    if (!activo) {
      // Un bloque que deja el lienzo no se lleva marcas de él.
      el.querySelectorAll<HTMLElement>(":scope > [data-fuera]").forEach((f) => f.removeAttribute("data-fuera"));
      return undefined;
    }
    // Solo en una celda del lienzo, que es donde la hoja oculta las filas y escribe la nota (`editor/lienzo.css`).
    if (!el.closest(".tablero-celda-contenido")) return undefined;
    const marco = el.closest<HTMLElement>(".tb-bloque");
    let cuadro = 0;
    const medir = () => dejarFueraEnLaCelda(el);
    const pedir = () => {
      if (typeof requestAnimationFrame !== "function") return medir();
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(medir);
    };
    medir();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(pedir);
    if (marco) ro?.observe(marco);
    ro?.observe(el);
    // Las filas llegan con las cifras y cambian con el filtro; los atributos que escribe la medida no cuentan.
    const mo = typeof MutationObserver === "undefined" ? null : new MutationObserver(pedir);
    mo?.observe(el, { childList: true });
    const letras = typeof document !== "undefined" ? document.fonts : undefined;
    letras?.addEventListener?.("loadingdone", pedir);
    return () => {
      if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(cuadro);
      ro?.disconnect();
      mo?.disconnect();
      letras?.removeEventListener?.("loadingdone", pedir);
      const cuerpo = el.closest<HTMLElement>(".tb-bloque-cuerpo");
      cuerpo?.removeAttribute("data-quedan");
      cuerpo?.removeAttribute("data-cuales");
    };
  }, [lista, activo]);
}
