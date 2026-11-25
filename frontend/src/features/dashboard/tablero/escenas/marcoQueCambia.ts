/**
 * Los textos del marco entre dos escenas (prototipo aprobado, `escenario.js`, `cambiarTexto`): un texto que cambia entra
 * mientras el anterior se desvanece encima; uno que no cambió se queda quieto, sin volver a fundirse (inventario del
 * 2026-11-25, 1.6: la ceja y el titular parpadeaban en cada viaje aunque dijeran lo mismo). La base del pie no está aquí:
 * nunca se funde, solo cambia su número y cuenta (`cifrasQueEsperan.ts`).
 *
 * Se compara el texto y la caja de layout de cada pieza: la misma frase en otro lugar también se funde.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

export type PiezaDelMarco = "ceja" | "titular" | "columna" | "franja";

export const PIEZAS_DEL_MARCO: readonly (readonly [PiezaDelMarco, string])[] = [
  ["ceja", ":scope > .tb-esc-cab > .tb-esc-ceja"],
  ["titular", ":scope > .tb-esc-cab > .tb-esc-titular"],
  ["columna", ":scope > .tb-esc-columna"],
  ["franja", ":scope > .tb-esc-franja"],
];

/** Lo que se ve de cada pieza: su texto y su caja, o `null` si la escena no la tiene. */
export type FirmaDelMarco = Readonly<Record<PiezaDelMarco, string | null>>;

export const SIN_MARCO: FirmaDelMarco = { ceja: null, titular: null, columna: null, franja: null };

/**
 * Lo que tarda en entrar un texto que cambió, con su espera: el anterior sale primero (`vuelo.ts`, `DURACION_DE_SALIDA_DEL_TEXTO_MS`,
 * 100 ms) y el nuevo empieza a verse a los 120 ms, así ningún cuadro muestra un texto sobre otro.
 */
export const ENTRADA_DEL_TEXTO_MS = 460;
export const ESPERA_DEL_TEXTO_MS = 120;
const ESPERA_DEL_TEXTO = ESPERA_DEL_TEXTO_MS / ENTRADA_DEL_TEXTO_MS;

export function firmaDelMarco(raiz: HTMLElement): FirmaDelMarco {
  const firma: Record<PiezaDelMarco, string | null> = { ...SIN_MARCO };
  for (const [pieza, selector] of PIEZAS_DEL_MARCO) {
    const el = raiz.querySelector<HTMLElement>(selector);
    firma[pieza] = el ? `${(el.textContent ?? "").replace(/\s+/g, " ").trim()}|${el.offsetLeft}|${el.offsetTop}|${el.offsetWidth}|${el.offsetHeight}` : null;
  }
  return firma;
}

/** Las piezas que la escena nueva trae distintas (o nuevas): son las que se funden. */
export function piezasQueCambian(antes: FirmaDelMarco, ahora: FirmaDelMarco): PiezaDelMarco[] {
  return PIEZAS_DEL_MARCO.map(([p]) => p).filter((p) => ahora[p] !== null && ahora[p] !== antes[p]);
}

/** Las que siguen iguales: en la capa que sale no se ven (la de abajo ya las muestra quietas). */
export function piezasIguales(antes: FirmaDelMarco, ahora: FirmaDelMarco): PiezaDelMarco[] {
  return PIEZAS_DEL_MARCO.map(([p]) => p).filter((p) => ahora[p] !== null && ahora[p] === antes[p]);
}

type CajaDePieza = { x: number; y: number; w: number; h: number };
type Vuelo = { desde: CajaDePieza; hasta: CajaDePieza };

/** La caja de una pieza en su firma, o `null`. */
export function cajaDeLaFirma(firma: string | null): CajaDePieza | null {
  if (!firma) return null;
  const n = firma.split("|").slice(-4).map(Number);
  return n.length === 4 && n.every(Number.isFinite) ? { x: n[0], y: n[1], w: n[2], h: n[3] } : null;
}

const pisa = (a: CajaDePieza, b: CajaDePieza): boolean => a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
const entre = (a: CajaDePieza, b: CajaDePieza, t: number): CajaDePieza => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, w: a.w + (b.w - a.w) * t, h: a.h + (b.h - a.h) * t });

/**
 * Las piezas de la escena que sale que un gráfico cruza al volar en la primera mitad de su camino: salen casi de golpe
 * (`SALIDA_DE_LO_CRUZADO_MS`), antes de que el gráfico llegue debajo. Con la salida de siempre, la cifra destacada de la
 * escena anterior se leía sobre las barras que llegaban (tira 01 del 2026-11-25, primer cuadro).
 */
export function piezasCruzadas(antes: FirmaDelMarco, vuelos: Iterable<Vuelo>): PiezaDelMarco[] {
  const lista = [...vuelos];
  return PIEZAS_DEL_MARCO.map(([p]) => p).filter((p) => {
    const c = cajaDeLaFirma(antes[p]);
    return c !== null && lista.some((v) => [0, 0.125, 0.25, 0.375, 0.5].some((t) => pisa(entre(v.desde, v.hasta, t), c)));
  });
}

export const SALIDA_DE_LO_CRUZADO_MS = 40;

/** En la capa que sale: las piezas cruzadas (y las llamadas de las anotaciones, que van sobre los gráficos) salen ya. */
export function apartarLoCruzado(capa: HTMLElement, piezas: readonly PiezaDelMarco[]): Animation[] {
  const raiz = capa.querySelector<HTMLElement>(".tb-esc");
  if (!raiz) return [];
  const selectores = [...PIEZAS_DEL_MARCO.filter(([p]) => piezas.includes(p)).map(([, s]) => s), ":scope > .tb-lam-anots"];
  const out: Animation[] = [];
  for (const sel of selectores) {
    const el = raiz.querySelector<HTMLElement>(sel);
    if (el && typeof el.animate === "function") out.push(el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: SALIDA_DE_LO_CRUZADO_MS, easing: "linear", fill: "forwards" }));
  }
  return out;
}

/** Funde la entrada de las piezas que cambiaron. Devuelve las animaciones. */
export function fundirLoQueCambia(raiz: HTMLElement, piezas: readonly PiezaDelMarco[]): Animation[] {
  const out: Animation[] = [];
  for (const [pieza, selector] of PIEZAS_DEL_MARCO) {
    if (!piezas.includes(pieza)) continue;
    const el = raiz.querySelector<HTMLElement>(selector);
    if (!el || typeof el.animate !== "function") continue;
    out.push(el.animate([{ opacity: 0 }, { opacity: 0, offset: ESPERA_DEL_TEXTO }, { opacity: 1 }], { duration: ENTRADA_DEL_TEXTO_MS, easing: "linear", fill: "backwards" }));
  }
  return out;
}
