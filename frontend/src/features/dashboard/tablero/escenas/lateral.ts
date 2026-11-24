/**
 * Columna lateral de una escena (la tarjeta de diferencias de Presentar, diseño del menú de una opción, "Cómo se
 * reacomoda la escena"): ocupa el 38 % del ancho de la zona de evidencia, a la derecha, y los bloques se recomponen en
 * lo que queda (`reparto.ts`, `zonaConLateral`).
 *
 * La columna y los gráficos se alinean arriba y el conjunto queda centrado en el alto de la zona: si la columna es más
 * alta que los gráficos, los gráficos suben hasta su borde de arriba; si es más baja, la columna empieza donde empiezan
 * los gráficos. Se mide por layout (`offsetTop` por la cadena de `offsetParent`, como el vuelo), nunca con
 * `getBoundingClientRect`, y se corre con los bloques ya ajustados a su caja.
 *
 * El escenario solo reserva el lugar: dentro va la tarjeta guardada en la escena o, en Presentar, la abierta en vivo.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import type { ReactNode } from "react";
import { ZONA } from "./reparto";
import { cajaDeLayout } from "./vuelo";

/** Lo que una escena muestra en su columna lateral. */
export type LateralDeEscena = {
  /** Clave del vuelo: la columna entra desde la derecha como un gráfico traído. */
  clave: string;
  /** Fracción del ancho de la zona de evidencia. */
  ancho: number;
  nodo: ReactNode;
};

/** Clave de la tarjeta de diferencias, guardada o abierta en vivo: es la misma columna, y entre dos escenas sigue en su sitio. */
export const CLAVE_DE_LA_TARJETA = "tarjeta";
/** Ancho de la tarjeta de diferencias: el 38 % de la zona (432 px de lámina). */
export const ANCHO_DE_LA_TARJETA = 0.38;
/** Desde dónde entra la columna lateral: desde la derecha, como un gráfico traído. */
export const ENTRADA_DEL_LATERAL: [number, number] = [72, 0];

/** Alto y arriba de lo que se ve en la zona de los gráficos (rótulos y cuerpo de cada bloque encendido). */
export type Franja = { arriba: number; abajo: number };

/**
 * Dónde empieza el conjunto: la columna (de alto `alto`) y los gráficos (de `graficos`) alineados arriba, centrados
 * juntos en la zona. Devuelve el borde de arriba de la columna y cuánto suben (negativo) los gráficos. Geometría pura.
 */
export function alineacionDelLateral(alto: number, graficos: Franja | null, zona: { y: number; h: number } = ZONA): { arriba: number; desplazamiento: number } {
  const g = graficos && graficos.abajo > graficos.arriba ? graficos : null;
  const conjunto = Math.min(zona.h, Math.max(alto, g ? g.abajo - g.arriba : 0));
  const arriba = zona.y + Math.max(0, (zona.h - conjunto) / 2);
  if (!g) return { arriba, desplazamiento: 0 };
  // Los gráficos solo suben (nunca bajan de donde los dejó su ajuste) y nunca salen de la zona por arriba.
  const desplazamiento = Math.min(0, Math.max(zona.y - g.arriba, arriba - g.arriba));
  return { arriba: g.arriba + desplazamiento, desplazamiento };
}

// Dos selectores y no `> :is(cab, .tb-lam-bloque > *)`: ese pedía que un mismo elemento fuera hijo del bloque y de
// `.tb-lam-bloque` a la vez, solo casaba la cabecera, y sin ella la tarjeta se centraba en vez de alinearse arriba.
// En la vista general, el lugar de un bloque atenuado también se ve (con su nombre): cuenta por su caja entera.
const ENCENDIDO = ".tb-esc-bloque:not([data-tenue]):not([data-oculto])";
const SELECTOR_VISIBLE = `${ENCENDIDO} > .tb-esc-bloque-cab, ${ENCENDIDO} > .tb-lam-bloque > *, .tb-esc-bloque[data-tenue]:not([data-oculto])`;

/** La franja que ocupan los gráficos que se ven, por layout, relativa a la escena. */
export function franjaDeLosGraficos(raiz: HTMLElement): Franja | null {
  const cajas = [...raiz.querySelectorAll<HTMLElement>(SELECTOR_VISIBLE)].map((el) => cajaDeLayout(el, raiz)).filter((c) => c.h > 0);
  if (!cajas.length) return null;
  return { arriba: Math.min(...cajas.map((c) => c.y)), abajo: Math.max(...cajas.map((c) => c.y + c.h)) };
}

/**
 * Alinea la columna lateral con los gráficos: mueve su contenido (`--esc-lateral-y`) y desplaza los gráficos en
 * vertical (`--esc-graficos-y`) con `translate`, que no cambia el layout que mide el vuelo. Sin columna, los gráficos
 * vuelven a su sitio.
 */
export function alinearLateral(raiz: HTMLElement): void {
  const bloques = raiz.querySelector<HTMLElement>(".tb-esc-bloques");
  const lateral = raiz.querySelector<HTMLElement>(".tb-esc-lateral");
  const contenido = lateral?.firstElementChild instanceof HTMLElement ? lateral.firstElementChild : null;
  // En foco la tarjeta y el gráfico tienen el alto de la zona: no hay nada que alinear.
  if (!lateral || !contenido || raiz.dataset.disposicion) {
    lateral?.style.removeProperty("--esc-lateral-y");
    bloques?.style.removeProperty("--esc-graficos-y");
    return;
  }
  const { arriba, desplazamiento } = alineacionDelLateral(contenido.offsetHeight, franjaDeLosGraficos(raiz));
  lateral.style.setProperty("--esc-lateral-y", `${Math.round(arriba - ZONA.y)}px`);
  bloques?.style.setProperty("--esc-graficos-y", `${Math.round(desplazamiento)}px`);
}

/**
 * Vuelve a alinear la columna cuando cambia de alto su contenido o el dibujo de un gráfico: el dibujo toma su tamaño
 * final después del vuelo y de la llegada de las cifras, y con el alto fijo de la tarjeta la columna sola no avisa.
 * Devuelve la función que deja de vigilar. `alinear` se puede sustituir en las pruebas.
 */
export function vigilarLateral(raiz: HTMLElement, alinear: (raiz: HTMLElement) => void = alinearLateral): () => void {
  if (typeof ResizeObserver === "undefined") return () => undefined;
  const ro = new ResizeObserver(() => alinear(raiz));
  const contenido = raiz.querySelector(".tb-esc-lateral > *");
  if (contenido) ro.observe(contenido);
  raiz.querySelectorAll(SELECTOR_VISIBLE).forEach((el) => ro.observe(el));
  return () => ro.disconnect();
}
