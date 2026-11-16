import { escalaGrafica } from "../../../../hojasRuta/mapa/lienzo/camara";

/**
 * La leyenda (abajo a la izquierda) y el pie del lienzo (escala y zoom, abajo
 * a la derecha) no se tocan. La escala cambia de ancho con el zoom (de 70 a
 * 175 px), así que la reserva fija de la leyenda (`100% - 240px`) no bastaba:
 * a 1024 px la escala de "1 km" se montaba 14 px sobre ella. El ancho del pie
 * se calcula en cada cuadro con la misma escala que pinta el lienzo; la
 * leyenda se limita a lo que queda a su izquierda y, si lo que queda no da
 * para una leyenda legible, el pie sube sobre ella.
 */

/** Relleno lateral (10 + 10) y borde (1 + 1) de la cápsula de la escala, como en `lienzoMapa.css`. */
export const MARCO_DE_ESCALA = 22;
/** Separación entre la escala y el zoom (`gap` de `.hr-lienzo-pie`). */
export const ESPACIO_DEL_PIE = 8;
/** Márgenes: 12 px de la leyenda al borde, 12 del pie al borde y 12 de aire entre ambos. */
export const MARGENES_DEL_PIE = 36;
/** Por debajo de este ancho la leyenda partiría en demasiadas filas: el pie sube sobre ella. */
export const LEYENDA_MINIMA = 220;

export function anchoDeLaEscala(escala: number): number {
  return Math.ceil(escalaGrafica(escala).px) + MARCO_DE_ESCALA;
}

export type ReservaDelPie = { pie: number; modo: "al-lado" | "encima" };

/**
 * Cuánto ocupa el pie y dónde va: al lado de la leyenda si a ella le quedan
 * al menos `LEYENDA_MINIMA` px; si no, encima de ella.
 */
export function reservaDelPie(anchoDelLienzo: number, escala: number, anchoDelZoom: number): ReservaDelPie {
  const pie = anchoDeLaEscala(escala) + ESPACIO_DEL_PIE + Math.ceil(anchoDelZoom);
  const queda = anchoDelLienzo - pie - MARGENES_DEL_PIE;
  return { pie, modo: queda >= LEYENDA_MINIMA ? "al-lado" : "encima" };
}

/**
 * Aplica la reserva al lienzo (variables y `data-pie` de su raíz, que lee
 * `lienzoMonitoreo.css`). Devuelve `true` si algo cambió: la leyenda pudo
 * cambiar de alto y el borde libre de abajo se vuelve a medir en otro cuadro.
 */
export function aplicarReservaDelPie(raiz: HTMLElement, escala: number): boolean {
  const zoom = raiz.querySelector<HTMLElement>(".hr-lienzo-zoom");
  const leyenda = raiz.querySelector<HTMLElement>(".hr-lienzo-leyenda");
  if (!zoom || !leyenda || !raiz.clientWidth || !zoom.offsetWidth) return false;
  const { pie, modo } = reservaDelPie(raiz.clientWidth, escala, zoom.offsetWidth);
  let cambio = false;
  const poner = (nombre: string, valor: string) => {
    if (raiz.style.getPropertyValue(nombre) === valor) return;
    raiz.style.setProperty(nombre, valor);
    cambio = true;
  };
  poner("--mon-lienzo-pie", `${pie}px`);
  if (raiz.dataset.pie !== modo) {
    raiz.dataset.pie = modo;
    cambio = true;
  }
  if (modo === "encima") poner("--mon-lienzo-leyenda-alto", `${leyenda.offsetHeight}px`);
  return cambio;
}
