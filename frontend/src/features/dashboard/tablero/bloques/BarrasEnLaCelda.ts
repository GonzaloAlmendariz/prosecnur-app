/**
 * Barras en una celda del lienzo de Diseño. Las filas de la rejilla son fijas (E3): un bloque no crece con su contenido ni
 * se desplaza, y lo que no cabe quedaba recortado por la celda, con una fila partida a la mitad y sin aviso (verificación
 * final del 2026-11-25: "¿Cuál describe mejor su situación laboral actual?", 6 opciones, mostraba 4 a 1366 y a 1024).
 *
 * Como en la escena (`escenas/ajuste.ts`), las filas que no caben salen enteras, desde abajo, y el cuerpo dice cuántas y
 * cuáles ("y 2 más: No sabe, Prefiere no responder"), con la base del pie a la vista. La nota la escribe la hoja del lienzo
 * (`editor/lienzo.css`, `data-quedan` y `data-cuales`). No toca ninguna cifra: solo qué filas se ven.
 *
 * Desde el 2026-11-26 vale también en la celda de la página que se lee (Vista previa, visor publicado): sus filas son fijas
 * como las del lienzo (enmienda al ADR 0151), y la nota la escribe `bloques.css`. En pantalla completa no se marca nada.
 *
 * Mide por layout dentro del marco del bloque, que recorta: en el DOM de pruebas no hay geometría y nada se marca.
 */

import { useLayoutEffect, type RefObject } from "react";

/**
 * Filas de la lista que pueden quedar fuera: las opciones y las de resumen (su separador sale con las de resumen), en
 * las barras divergentes cada enunciado (ítem 16 del checklist del 2026-11-26), en la escala apilada cada pregunta y en
 * la tabla cada fila de su cuerpo (la lista es el `tbody`; la fila de la base, en el `tfoot`, queda siempre) y en el
 * mapa de calor cada pregunta. Desde la revisión de la guía del 2026-12-08, también cada grupo del cruce apilado (y del
 * comparado en barras apiladas), cada opción del cruce agrupado (y de las barras pegadas) y cada dato de la ficha
 * técnica, y cada opción de la brecha por opción: en su celda mínima se desvanecían a media fila. Desde la tanda 10 del
 * 2026-12-09, cada pregunta de la lista de valores del radar (`li[data-n]`). Desde el 2026-12-19, cada opción del ranking de
 * una pregunta de ordenamiento (con 13 medios su última fila quedaba cortada a media altura).
 */
export const FILAS = ":scope > .tb-barra, :scope > .tb-div-fila, :scope > .tb-escala-fila, :scope > tr, :scope > .tb-calor-fila, :scope > .tb-cruce-fila, :scope > .tb-agrupada, :scope > .tb-brecha-op-fila, :scope > div:has(> dt), :scope > li[data-n], :scope > .tb-orden-fila";

/** El rótulo de una fila: el de su clase o, en la ficha técnica, el dato (`dt`) o la cabecera de su fila (`th`). */
const ROTULOS = ".tb-barra-rot, .tb-escala-rot, .tb-tabla-rot, .tb-calor-rot, .tb-cruce-nombre, .tb-agrupada-rot, .tb-orden-rot";

/** El nombre de una fila: el texto de su rótulo, sin la base que pueda llevar al lado. */
function nombreDeFila(f: HTMLElement): string {
  const rotulo = f.querySelector<HTMLElement>(ROTULOS) ?? f.querySelector<HTMLElement>(":scope > dt, :scope > th, :scope > span[title]");
  if (!rotulo) return "";
  return [...rotulo.childNodes]
    .filter((n) => n.nodeType === 3)
    .map((n) => n.textContent ?? "")
    .join("")
    .trim()
    // Un enunciado que termina en punto no deja "suficientes., La biblioteca" en la lista de la nota.
    .replace(/[.:;,]+$/, "");
}

/**
 * Los nombres de las filas fuera, tal como van tras "y N más": enteros si caben en una línea del ancho del cuerpo; si no,
 * nada (la nota dice solo cuántas). Se mide con un texto oculto de la misma letra que la nota (`.tb-quedan-medida`).
 */
export function cualesCaben(cuerpo: HTMLElement, quedan: number, nombres: readonly string[]): string {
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

/** Borde de abajo de una fila. Una fila sin caja propia (`display: contents`, la del mapa de calor) mide por sus celdas. */
function fondoDeFila(f: HTMLElement): number {
  if (f.getClientRects().length) return f.getBoundingClientRect().bottom;
  return Math.max(0, ...[...f.children].map((c) => c.getBoundingClientRect().bottom));
}

/** Borde de abajo de lo que el marco deja ver, en píxeles de pantalla. */
function fondoVisible(marco: HTMLElement): number {
  const r = marco.getBoundingClientRect();
  const k = r.height / (marco.offsetHeight || 1) || 1;
  return r.bottom - (Number.parseFloat(getComputedStyle(marco).borderBottomWidth) || 0) * k;
}

/** ¿La lista vive en una celda de filas fijas (lienzo o página que se lee)? Una lámina y una escena tienen su ajuste. */
export function recortaEnSuCelda(lista: HTMLElement): boolean {
  return lista.closest(".tablero-celda-contenido, .tb-celda") !== null;
}

/** ¿La celda de la lista está en pantalla completa? Ahí se ve todo. */
export function enPantallaCompleta(lista: HTMLElement): boolean {
  const celda = lista.closest(".tb-celda");
  return celda !== null && typeof document !== "undefined" && document.fullscreenElement === celda;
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
  if (!cuerpo || !marco || !filas.length || marco.offsetHeight <= 0 || enPantallaCompleta(lista)) return 0;
  const fondo = fondoVisible(marco);
  const ultima = filas[filas.length - 1];
  const pie = marco.querySelector<HTMLElement>(":scope > .tb-bloque-pie");
  // Lo que cuenta del pie es su texto: su relleno de abajo puede quedar bajo el borde sin cortar la base.
  // En el lienzo a escala el relleno se lee en píxeles de CSS y se pasa a los de pantalla, como el borde del marco.
  const escala = pie ? marco.getBoundingClientRect().height / (marco.offsetHeight || 1) || 1 : 1;
  const rellenoDelPie = pie ? (Number.parseFloat(getComputedStyle(pie).paddingBottom) || 0) * escala : 0;
  const pieAbajo = () => (pie ?? cuerpo).getBoundingClientRect().bottom - rellenoDelPie;
  // Caben todas solo si la última fila y el pie entran: con la última a la vista, el pie con la base quedaba cortado
  // (propuesta de tablero del 2026-11-27, una lista de 10 opciones con un rótulo en dos líneas).
  if (fondoDeFila(ultima) <= fondo + 1 && pieAbajo() <= fondo + 1) return 0;
  // Cuántas filas se ven: la mayor cantidad que entra, por búsqueda binaria. Cada prueba escribe una vez las marcas y
  // lee dos bordes (la última fila a la vista y el pie), así que el navegador rehace el diseño unas pocas veces y no
  // una por fila: con 43 filas eran 937 lecturas, cada una tras una escritura (editor lento, 2026-11-26).
  const n = filas.length;
  const mostrar = (vistas: number) => {
    for (let i = 0; i < n; i += 1) {
      if (i < vistas) filas[i].removeAttribute("data-fuera");
      else filas[i].dataset.fuera = "si";
    }
    cuerpo.dataset.quedan = String(n - vistas);
  };
  const entra = (vistas: number): boolean => {
    mostrar(vistas);
    const filaAbajo = fondoDeFila(filas[vistas - 1]);
    return filaAbajo <= fondo + 1 && pieAbajo() <= fondo + 1;
  };
  // Al menos una fila queda; con todas no entra (ya se vio arriba).
  let vistas = 1;
  let desde = 1;
  let hasta = n - 1;
  while (desde <= hasta) {
    const medio = (desde + hasta) >> 1;
    if (entra(medio)) {
      vistas = medio;
      desde = medio + 1;
    } else {
      hasta = medio - 1;
    }
  }
  mostrar(vistas);
  const fuera = n - vistas;
  if (!fuera) {
    // Una sola fila que no entra: se queda, y no hay nota de "y 0 más".
    cuerpo.removeAttribute("data-quedan");
    return 0;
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

/** Devuelve a la vista todas las filas y quita la nota de las que faltaban. */
export function quitarMarcas(lista: HTMLElement): void {
  lista.querySelectorAll<HTMLElement>("[data-fuera]").forEach((f) => f.removeAttribute("data-fuera"));
  lista.style.removeProperty("--tb-filas-vistas");
  const cuerpo = lista.closest<HTMLElement>(".tb-bloque-cuerpo");
  cuerpo?.removeAttribute("data-quedan");
  cuerpo?.removeAttribute("data-cuales");
}

/**
 * Vigila la lista en su celda (lienzo o página): vuelve a decidir qué filas se ven cuando cambia el tamaño del marco o de
 * la lista, cuando cambian sus filas y al entrar o salir de pantalla completa. Con `activo` en falso no marca nada.
 * `dejarFuera` decide qué filas salen; los puntos comparados traen la suya (`comparado/puntosEnLaCelda.ts`).
 */
export function useBarrasEnLaCelda(lista: RefObject<HTMLElement | null>, activo: boolean, dejarFuera: (lista: HTMLElement) => number = dejarFueraEnLaCelda): void {
  useLayoutEffect(() => {
    const el = lista.current;
    if (!el) return undefined;
    if (!activo) {
      // Un bloque que deja el lienzo no se lleva marcas de él.
      el.querySelectorAll<HTMLElement>(":scope > [data-fuera]").forEach((f) => f.removeAttribute("data-fuera"));
      return undefined;
    }
    // Solo en una celda de filas fijas, que es donde la hoja oculta las filas y escribe la nota (`editor/lienzo.css`,
    // `bloques.css`).
    if (!recortaEnSuCelda(el)) return undefined;
    const marco = el.closest<HTMLElement>(".tb-bloque");
    // Mientras el analista redimensiona el bloque no se mide: se mide al soltar (la celda deja `is-redimensionando`).
    const celda = el.closest<HTMLElement>(".tablero-celda");
    const enGesto = () => celda?.classList.contains("is-redimensionando") === true;
    let pendiente = false;
    let cuadro = 0;
    const medir = () => {
      if (enGesto()) {
        pendiente = true;
        return 0;
      }
      pendiente = false;
      return dejarFuera(el);
    };
    const pedir = () => {
      if (enGesto()) {
        pendiente = true;
        return undefined;
      }
      if (typeof requestAnimationFrame !== "function") return medir();
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(medir);
    };
    medir();
    // Al imprimir desde el menú del navegador, la hoja da a cada bloque el alto de su contenido: las filas que la
    // pantalla dejó fuera vuelven, y al cerrar el diálogo se mide otra vez.
    const alImprimir = () => {
      cancelAnimationFrame(cuadro);
      quitarMarcas(el);
    };
    window.addEventListener("beforeprint", alImprimir);
    window.addEventListener("afterprint", pedir);
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(pedir);
    if (marco) ro?.observe(marco);
    ro?.observe(el);
    // Las filas llegan con las cifras y cambian con el filtro; los atributos que escribe la medida no cuentan.
    const mo = typeof MutationObserver === "undefined" ? null : new MutationObserver(pedir);
    mo?.observe(el, { childList: true });
    // Al soltar el gesto, la medida que quedó pendiente.
    const alSoltar = typeof MutationObserver === "undefined" || !celda ? null : new MutationObserver(() => {
      if (pendiente && !enGesto()) pedir();
    });
    if (celda) alSoltar?.observe(celda, { attributes: true, attributeFilter: ["class"] });
    const letras = typeof document !== "undefined" ? document.fonts : undefined;
    letras?.addEventListener?.("loadingdone", pedir);
    if (typeof document !== "undefined") document.addEventListener("fullscreenchange", pedir);
    return () => {
      window.removeEventListener("beforeprint", alImprimir);
      window.removeEventListener("afterprint", pedir);
      if (typeof document !== "undefined") document.removeEventListener("fullscreenchange", pedir);
      if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(cuadro);
      ro?.disconnect();
      mo?.disconnect();
      alSoltar?.disconnect();
      letras?.removeEventListener?.("loadingdone", pedir);
      const cuerpo = el.closest<HTMLElement>(".tb-bloque-cuerpo");
      cuerpo?.removeAttribute("data-quedan");
      cuerpo?.removeAttribute("data-cuales");
    };
  }, [lista, activo, dejarFuera]);
}
