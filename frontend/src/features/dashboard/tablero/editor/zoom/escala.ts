/**
 * Escala del lienzo de Diseño (auditoría del editor, E1 y E2; Dirección: la página se arma a 1,200 px de ancho de
 * lector y se muestra a escala). La forma de cada bloque es la que se publica porque la página siempre se arma al
 * mismo ancho; lo único que cambia con la ventana es la escala a la que se ve.
 *
 * - "Ajustar al ancho" (de partida): la página llena el ancho del lienzo, sin pasar de 100 %.
 * - "Página entera": la página cabe entera en el alto y en el ancho del lienzo.
 * - Niveles fijos: 25, 33, 50, 67, 75 y 100 %; Acercar y Alejar van al nivel siguiente desde la escala vigente.
 *
 * Puro: lo prueba `escala.test.ts`.
 */

/** Ancho de la página del lector, en píxeles: la rejilla de 12 columnas se arma siempre a este ancho. */
export const ANCHO_DEL_LECTOR = 1200;

export const NIVELES = [0.25, 0.33, 0.5, 0.67, 0.75, 1] as const;

/** La escala más chica con que "Página entera" dibuja una página muy larga. */
const MINIMO_PAGINA_ENTERA = 0.1;

export type ModoDeZoom = "ancho" | "pagina" | "nivel";

export type Zoom = { modo: ModoDeZoom; nivel: number };

/** Lo que mide el lienzo por dentro (sin su relleno) y lo que mide la página sin escalar. */
export type MedidasDelLienzo = { anchoUtil: number; altoUtil: number; altoPagina: number };

const piso = (v: number) => Math.floor(v * 1000) / 1000;

/** Escala con que la página llena el ancho útil, sin pasar de 100 %. */
export function escalaAlAncho(anchoUtil: number): number {
  if (!(anchoUtil > 0)) return 1;
  return Math.min(1, piso(anchoUtil / ANCHO_DEL_LECTOR));
}

/** Escala con que la página cabe entera, a lo alto y a lo ancho. */
export function escalaDePaginaEntera(m: MedidasDelLienzo): number {
  const alAncho = escalaAlAncho(m.anchoUtil);
  if (!(m.altoUtil > 0) || !(m.altoPagina > 0)) return alAncho;
  return Math.max(MINIMO_PAGINA_ENTERA, Math.min(alAncho, piso(m.altoUtil / m.altoPagina)));
}

/** La página ya cabe entera al ancho: "Página entera" daría la misma escala que "Ajustar al ancho". */
export function paginaEnteraIgualAlAncho(m: MedidasDelLienzo): boolean {
  return Math.abs(escalaDePaginaEntera(m) - escalaAlAncho(m.anchoUtil)) < 0.001;
}

export function escalaDelLienzo(zoom: Zoom, m: MedidasDelLienzo): number {
  if (zoom.modo === "pagina") return escalaDePaginaEntera(m);
  if (zoom.modo === "nivel") return zoom.nivel;
  return escalaAlAncho(m.anchoUtil);
}

/** Parte del alto visible del lienzo que queda libre bajo el último bloque. */
const FRACCION_DE_AIRE = 0.6;
/** Lo mínimo libre bajo el último bloque, en píxeles de pantalla, para un lienzo muy bajo o aún sin medir. */
const AIRE_MINIMO = 280;

/**
 * Espacio libre bajo la página del editor, en píxeles de pantalla: algo más de media pantalla del lienzo, para bajar
 * más allá del último bloque y tener dónde soltar. No depende de la escala (se mide en la pantalla, no en la página) ni
 * entra en la página: no cambia la rejilla, no se guarda y no existe en Vista previa ni en el publicado.
 */
export function aireBajoLaPagina(altoUtil: number): number {
  if (!(altoUtil > 0)) return AIRE_MINIMO;
  return Math.max(AIRE_MINIMO, Math.round(altoUtil * FRACCION_DE_AIRE));
}

/** El nivel siguiente desde la escala vigente; `null` si ya está en el extremo. */
export function nivelSiguiente(actual: number, hacia: "mas" | "menos"): number | null {
  const margen = 0.001;
  if (hacia === "mas") return NIVELES.find((n) => n > actual + margen) ?? null;
  return [...NIVELES].reverse().find((n) => n < actual - margen) ?? null;
}

/** "56 %": la escala como la lee quien arma, redondeada al entero. */
export function porcentaje(escala: number): string {
  return `${Math.round(escala * 100)} %`;
}
