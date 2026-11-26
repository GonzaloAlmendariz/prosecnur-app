/**
 * El viaje entre escenas, "vuelo con reacomodo" (decisión del dueño del 2026-11-22; prototipo
 * aprobado, `escenario.js`, `ir`, `entrar`, `salir`, `ladoDeEntrada`).
 *
 * - Un bloque que sigue en la escena siguiente se desplaza y cambia de tamaño: se anima su caja
 *   (izquierda, arriba, ancho y alto), así el contenido se vuelve a dibujar en cada cuadro a su
 *   tamaño real y nunca se amplía como imagen. Su letra vuela con la caja (`vueloDeFoco.ts`, `volarLetras`).
 * - Los que salen se desvanecen; los que entran llegan desde el lado en que están en la página y, si su lugar
 *   todavía lo cruza un bloque que vuela, esperan a que lo deje libre (nunca un gráfico montado sobre otro).
 * - Mismo encuadre con otro estado: la cámara no se mueve (las barras van del valor anterior al
 *   nuevo con su propia animación).
 * - Otra página: vista general breve de la página nueva y vuelo a su encuadre (`"pagina"`, prototipo, `ir`).
 * - Una escena con clase, `movimiento.llegada = "fundido"` o el movimiento reducido del sistema: fundido.
 * - Una sola curva y una sola duración (`movimientoDelRecorrido.ts`); `por_partes` escalona las entradas 60 ms.
 *
 * Todo se mide por layout (`offsetLeft`/`offsetTop`/`offsetWidth`/`offsetHeight` por la cadena de
 * `offsetParent`), nunca con `getBoundingClientRect`, que incluye los transforms en curso: una
 * entrada a medio camino no debe leerse como un desplazamiento.
 */

import type { Escena } from "../modelo/tipos";
import { avanceDeLaCurva, CURVA_DEL_RECORRIDO, DESFASE_DEL_RECORRIDO_MS, DURACION_DEL_RECORRIDO_MS } from "./movimientoDelRecorrido";
import { ZONA, type Caja } from "./reparto";

export const DURACION_DE_VUELO_MS = DURACION_DEL_RECORRIDO_MS;
/** Los gráficos que salen se desvanecen en su sitio mientras entra lo nuevo (prototipo, `salir`). */
export const DURACION_DE_SALIDA_MS = 180;
/**
 * Los textos del marco que salen (titular, cifra destacada, frase, llamadas) se van antes: con 180 ms la cifra destacada
 * de la escena anterior todavía se leía sobre las barras que llegaban a los 90 ms (inventario del 2026-11-25, falta 10),
 * y el texto nuevo empieza a verse cuando el anterior ya no está (`marcoQueCambia.ts`).
 */
export const DURACION_DE_SALIDA_DEL_TEXTO_MS = 100;
/** Fundido cruzado: la escena nueva está debajo y la anterior se desvanece encima, en el tiempo del recorrido. */
export const DURACION_DE_FUNDIDO_MS = DURACION_DEL_RECORRIDO_MS;
/** Las entradas esperan a que empiece el vuelo y, por partes, se escalonan. */
export const RETRASO_DE_ENTRADA_MS = 140;
export const ESCALON_POR_PARTES_MS = DESFASE_DEL_RECORRIDO_MS;
const TOPE_DEL_ESCALON_MS = 300;
/** La curva única del recorrido. */
export const CURVA_DE_VUELO = CURVA_DEL_RECORRIDO;
/** Lo más que una entrada espera a que su lugar quede libre: después entra aunque algo siga cruzando. */
export const TOPE_DE_LA_ESPERA_POR_CRUCE = 0.6;

/** `pagina`: a otra página, con la vista general de la página nueva antes del vuelo a su encuadre. */
export type Llegada = "corte" | "fundido" | "viaje" | "estado" | "pagina";

const claves = (e: Escena) => e.encuadre.bloques.map((b) => `${b.lado ?? "u"}~${b.bloque}`).sort().join("|");

/** Cómo se llega de una escena a otra. */
export function llegadaEntre(previa: Escena | null, actual: Escena, movimientoReducido: boolean): Llegada {
  if (!previa || previa.id === actual.id) return "corte";
  if (movimientoReducido || actual.movimiento.llegada === "fundido" || previa.clase !== null || actual.clase !== null) return "fundido";
  const pa = previa.encuadre.pagina;
  const pb = actual.encuadre.pagina;
  // A otra página: vista general de la página nueva y vuelo a su encuadre (si la escena ya es la vista general, solo el vuelo).
  if (pa !== null && pb !== null && pa !== pb) return actual.composicion === "pagina" ? "viaje" : "pagina";
  if (previa.composicion === actual.composicion && claves(previa) === claves(actual) && previa.division === actual.division) return "estado";
  return "viaje";
}

/** Retraso de la entrada `orden` (0, 1, 2...). */
export function retrasoDeEntrada(orden: number, porPartes: boolean): number {
  return RETRASO_DE_ENTRADA_MS + (porPartes ? Math.min(orden * ESCALON_POR_PARTES_MS, TOPE_DEL_ESCALON_MS) : 0);
}

type Punto = { x: number; y: number };
const centro = (c: Caja): Punto => ({ x: c.x + c.w / 2, y: c.y + c.h / 2 });

/**
 * Desplazamiento desde el que entra un bloque: del lado de la página en que está respecto de lo que
 * mostraba la escena anterior (prototipo, `ladoDeEntrada`). Sin referencia, sube desde abajo.
 */
export function ladoDeEntrada(lugar: Caja | null, anteriores: readonly Caja[]): [number, number] {
  if (!lugar) return [0, 28];
  const c = centro(lugar);
  if (!anteriores.length) return [0, 28];
  const ref = anteriores.map(centro).reduce((s, p) => ({ x: s.x + p.x / anteriores.length, y: s.y + p.y / anteriores.length }), { x: 0, y: 0 });
  const dx = c.x - ref.x;
  const dy = c.y - ref.y;
  if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return [0, 28];
  return Math.abs(dx) >= Math.abs(dy) * 1.2 ? [Math.sign(dx) * 72, 0] : [0, Math.sign(dy) * 56];
}

/**
 * La entrada desde abajo no pasa por el pie: el desplazamiento vertical se acorta para que el bloque arranque dentro de
 * la zona de evidencia (en el publicado, un gráfico que subía desde abajo pasaba sobre el texto del pie).
 */
export function entradaDentroDeLaZona([dx, dy]: [number, number], fin: Caja, fondo: number): [number, number] {
  if (dy <= 0) return [dx, dy];
  return [dx, Math.max(0, Math.min(dy, fondo - (fin.y + fin.h)))];
}

/** Caja de un elemento por layout, relativa a `hasta` (un ancestro posicionado). */
export function cajaDeLayout(el: HTMLElement, hasta: HTMLElement): Caja {
  let x = 0;
  let y = 0;
  let nodo: HTMLElement | null = el;
  while (nodo && nodo !== hasta) {
    x += nodo.offsetLeft;
    y += nodo.offsetTop;
    const padre: Element | null = nodo.offsetParent;
    nodo = padre instanceof HTMLElement ? padre : null;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

const TOLERANCIA = 0.5;
export function mismaCaja(a: Caja, b: Caja): boolean {
  return Math.abs(a.x - b.x) <= TOLERANCIA && Math.abs(a.y - b.y) <= TOLERANCIA && Math.abs(a.w - b.w) <= TOLERANCIA && Math.abs(a.h - b.h) <= TOLERANCIA;
}

const enCurso = (el: HTMLElement): Animation[] =>
  typeof el.getAnimations === "function" ? el.getAnimations().filter((a) => a.playState === "running") : [];

/** La caja a mitad de camino entre dos, en la fracción `t`. */
const entre = (a: Caja, b: Caja, t: number): Caja => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, w: a.w + (b.w - a.w) * t, h: a.h + (b.h - a.h) * t });
const sePisan = (a: Caja, b: Caja): boolean => a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;

/**
 * Claves de los bloques que se cruzan al volar: dos vuelos cuyas cajas se pisan en algún momento del camino (se mira
 * al cuarto, a la mitad y a tres cuartos). El contenido de esos bloques se funde a mitad de vuelo para que sus textos
 * no se monten (escena 4 a 5 de la revisión del 2026-11-23).
 */
export function seCruzan(vuelos: ReadonlyMap<string, { desde: Caja; hasta: Caja }>): Set<string> {
  const out = new Set<string>();
  const lista = [...vuelos.entries()];
  for (let i = 0; i < lista.length; i += 1)
    for (let j = i + 1; j < lista.length; j += 1) {
      const [ka, a] = lista[i];
      const [kb, b] = lista[j];
      if ([0.25, 0.5, 0.75].some((t) => sePisan(entre(a.desde, a.hasta, t), entre(b.desde, b.hasta, t)))) {
        out.add(ka);
        out.add(kb);
      }
    }
  return out;
}

/**
 * Claves de los bloques que, al volar, pasan sobre el lugar de un bloque que sale (`salen`: sus cajas en la escena
 * anterior). Lo que sale se desvanece o se recoge mientras el otro llega: sin fundir los textos del que vuela, la leyenda de
 * la dona que crece se leía sobre las barras que se iban (de dos gráficos a uno solo, QA del 2026-11-25).
 */
export function pasanSobreLoQueSale(vuelos: ReadonlyMap<string, { desde: Caja; hasta: Caja }>, salen: readonly Caja[]): Set<string> {
  const out = new Set<string>();
  if (!salen.length) return out;
  for (const [k, v] of vuelos) if ([0.25, 0.5, 0.75].some((t) => salen.some((s) => sePisan(entre(v.desde, v.hasta, avanceDeLaCurva(t)), s)))) out.add(k);
  return out;
}

/**
 * Los textos de un bloque: los elementos que escriben su propio texto (rótulos, cifras, leyendas), no las marcas. Uno
 * dentro de otro ya elegido no se repite (su opacidad se multiplicaría).
 */
export function textosDe(el: HTMLElement): HTMLElement[] {
  const conTexto = (n: Element): n is HTMLElement => n instanceof HTMLElement && [...n.childNodes].some((c) => c.nodeType === 3 && (c.nodeValue ?? "").trim() !== "");
  const elegidos = new Set<Element>();
  for (const n of el.querySelectorAll("*")) {
    if (!conTexto(n)) continue;
    let p = n.parentElement;
    while (p && p !== el && !elegidos.has(p)) p = p.parentElement;
    if (!p || p === el) elegidos.add(n);
  }
  return [...elegidos] as HTMLElement[];
}

/** Lo menos que mide de alto un gráfico de la escena (en unidades de la lámina): menos es una ficha de la repisa. */
const ALTO_DE_UN_GRAFICO = 80;

/** Fundido de mitad de vuelo: se va en el primer 30 %, no se ve hasta el 55 % y vuelve al llegar. */
const FUNDIDO_DE_CRUCE: Keyframe[] = [{ opacity: 1 }, { opacity: 0, offset: 0.3 }, { opacity: 0, offset: 0.55 }, { opacity: 1 }];
/**
 * Los textos que pasan sobre lo que sale se van enseguida (en unos 40 ms): la caja del que vuela ya tiene su ancho final y
 * sus cifras quedaban sobre los rótulos del gráfico que se iba desde el primer cuadro (QA del 2026-11-25, cuadro de 124 ms).
 * Vuelven cuando lo que sale ya no está.
 */
const FUNDIDO_SOBRE_LO_QUE_SALE: Keyframe[] = [{ opacity: 1 }, { opacity: 0, offset: 0.08 }, { opacity: 0, offset: 0.55 }, { opacity: 1 }];

/**
 * Cuánto espera un bloque que entra a que su lugar quede libre (en ms desde que empieza el vuelo): mientras la caja de
 * algún bloque que vuela pisa la suya, entrar montaría un gráfico sobre otro (tira 01 del inventario del 2026-11-25, en
 * el publicado). Se recorre el vuelo con la curva del recorrido en pasos de un veinteavo; 0 si nada la pisa. Si lo que
 * vuela termina encima, la espera tiene tope (`TOPE_DE_LA_ESPERA_POR_CRUCE`).
 */
export function retrasoPorCruce(lugar: Caja, vuelos: ReadonlyMap<string, { desde: Caja; hasta: Caja }>, duracion = DURACION_DE_VUELO_MS): number {
  let ultimo = -1;
  for (let i = 0; i <= 20; i += 1) {
    const t = i / 20;
    const avance = avanceDeLaCurva(t);
    for (const v of vuelos.values()) if (sePisan(entre(v.desde, v.hasta, avance), lugar)) ultimo = t;
  }
  if (ultimo < 0) return 0;
  return Math.round(Math.min(ultimo + 1 / 20, TOPE_DE_LA_ESPERA_POR_CRUCE) * duracion);
}

const px = (c: Caja): Keyframe => ({ left: `${c.x}px`, top: `${c.y}px`, width: `${c.w}px`, height: `${c.h}px` });

/**
 * Lo más que un vuelo se adelanta para alcanzar el disparo. Dibujar una escena y llegar a su primer cuadro tarda de 25 a
 * 40 ms (medido el 2026-11-25 en el arnés en vivo): sin adelanto, a los 90 ms del disparo el vuelo iba en su cuadro 60 y
 * quedaba 11 puntos por detrás del prototipo. Un dibujo que tarda más no se salta: el vuelo empieza tarde antes que a
 * medio camino.
 */
export const TOPE_DEL_ADELANTO_MS = 120;

/** El adelanto de un vuelo que empieza `transcurrido` ms después del disparo. */
export const adelantoDelDisparo = (transcurrido: number): number => (Number.isFinite(transcurrido) ? Math.round(Math.max(0, Math.min(TOPE_DEL_ADELANTO_MS, transcurrido))) : 0);

/** Un cuadro a 60 Hz. */
const MARGEN_DE_UN_CUADRO_MS = 17;

const reloj = (): number => (typeof performance !== "undefined" ? performance.now() : Date.now());

/**
 * Lleva una animación recién creada al instante del disparo (`disparo`, en el reloj de `performance.now()`, el mismo de la
 * línea de tiempo del documento): arranca como si hubiera empezado entonces, con tope, y no en el primer cuadro después
 * de dibujar la escena.
 */
export function alcanzar(a: Animation, disparo: number | null): Animation {
  if (disparo === null || !Number.isFinite(disparo)) return a;
  const ahora = reloj();
  if (ahora - disparo <= 1) return a;
  // Nunca después de la hora del último cuadro: el cuadro siguiente puede llevar una hora anterior al disparo (la del
  // pulso de pantalla) y, con el inicio en el futuro, el vuelo se dibujaría en su lugar final un cuadro. Si la página
  // estaba quieta, esa hora es vieja: entonces basta un cuadro de margen.
  const inicio = ahora - adelantoDelDisparo(ahora - disparo);
  const cuadro = typeof document !== "undefined" && typeof document.timeline?.currentTime === "number" ? document.timeline.currentTime : inicio;
  a.startTime = Math.min(inicio, Math.max(cuadro, inicio - MARGEN_DE_UN_CUADRO_MS));
  return a;
}

const esDeLaHoja = (a: Animation): boolean =>
  (typeof CSSAnimation !== "undefined" && a instanceof CSSAnimation) || (typeof CSSTransition !== "undefined" && a instanceof CSSTransition);

/**
 * Lleva al instante del disparo las animaciones de `raiz` que todavía no avanzaron (las creadas en este dibujo: la letra,
 * el texto del marco, el énfasis). Las de la hoja solo si `conHoja` (la capa que sale); nunca una sin fin (la espera).
 */
export function alcanzarLoNuevo(raiz: HTMLElement, disparo: number | null, conHoja = false): void {
  if (disparo === null || typeof raiz.getAnimations !== "function") return;
  for (const a of raiz.getAnimations({ subtree: true })) {
    if ((!conHoja && esDeLaHoja(a)) || a.effect?.getComputedTiming().endTime === Infinity) continue;
    // Solo las que todavía no arrancaron (sin hora de inicio): las demás ya van en su camino.
    if (a.startTime === null) alcanzar(a, disparo);
  }
}

export type PasoDeVuelo = {
  /** Escenario (`.tb-esc`): los bloques se miden contra él. */
  raiz: HTMLElement;
  /** Caja de cada bloque al terminar la escena anterior, por su clave. */
  antes: Map<string, Caja>;
  llegada: Llegada;
  porPartes: boolean;
  /** Desde dónde entra cada bloque nuevo. */
  entradaDe: (clave: string) => [number, number];
  /** Se corre con las cajas ya en su lugar final y antes de animar (el ajuste de cada bloque a su caja). */
  antesDeAnimar?: () => void;
  /** Curva del vuelo (la del recorrido, si no se pide otra). */
  curva?: string;
  /** Cuándo se pidió el cambio (`performance.now()`): el vuelo arranca desde ese instante (`alcanzar`). */
  disparo?: number | null;
};

/**
 * Anima el paso a la escena recién dibujada y devuelve la caja final de cada bloque (la que la
 * escena siguiente usa como `antes`). Un bloque que ya volaba sale desde donde va (su caja de
 * layout en ese instante); uno quieto, desde la que tenía.
 */
export function volar({ raiz, antes, llegada, porPartes, entradaDe, antesDeAnimar, curva = CURVA_DE_VUELO, disparo = null }: PasoDeVuelo): Map<string, Caja> {
  const nodos = [...raiz.querySelectorAll<HTMLElement>("[data-esc-clave]")];
  const desde = new Map<string, Caja>();
  for (const el of nodos) {
    const clave = el.dataset.escClave ?? "";
    const vuela = enCurso(el);
    // A medio vuelo, el layout ya refleja dónde va: de ahí sale.
    if (vuela.length) desde.set(clave, cajaDeLayout(el, raiz));
    else if (antes.has(clave)) desde.set(clave, antes.get(clave) as Caja);
    for (const a of vuela) {
      // Cancelar rechaza su `finished`: se atiende para que no quede como rechazo sin manejar.
      Promise.resolve(a.finished).catch(() => undefined);
      a.cancel();
    }
  }
  antesDeAnimar?.();
  const despues = new Map<string, Caja>();
  for (const el of nodos) despues.set(el.dataset.escClave ?? "", cajaDeLayout(el, raiz));
  const vuelos = new Map<string, { desde: Caja; hasta: Caja }>();
  if (llegada === "viaje") {
    for (const [clave, fin] of despues) {
      const inicio = desde.get(clave);
      if (inicio && !mismaCaja(inicio, fin)) vuelos.set(clave, { desde: inicio, hasta: fin });
    }
  }
  const cruzados = seCruzan(vuelos);
  // Los gráficos que estaban en la escena anterior y no siguen: salen mientras los demás vuelan. Una ficha de la repisa
  // (la silueta de un gráfico que no se ve) no tiene texto que montar sobre el que vuela.
  const salen = [...antes].flatMap(([k, c]) => (despues.has(k) || c.h < ALTO_DE_UN_GRAFICO ? [] : [c]));
  const sobreLoQueSale = pasanSobreLoQueSale(vuelos, salen);
  let orden = 0;
  for (const el of nodos) {
    const clave = el.dataset.escClave ?? "";
    const fin = despues.get(clave) as Caja;
    if (typeof el.animate !== "function") continue;
    const inicio = desde.get(clave);
    if (llegada === "viaje" && inicio && !mismaCaja(inicio, fin)) {
      alcanzar(el.animate([px(inicio), px(fin)], { duration: DURACION_DE_VUELO_MS, easing: curva }), disparo);
      if (cruzados.has(clave)) {
        // El contenido se funde a mitad de vuelo y reaparece al llegar: dos bloques que se cruzan no montan sus textos.
        const contenido = [...el.children].filter((c): c is HTMLElement => c instanceof HTMLElement);
        for (const c of contenido) {
          if (typeof c.animate === "function") {
            alcanzar(c.animate(FUNDIDO_DE_CRUCE, { duration: DURACION_DE_VUELO_MS, easing: "linear" }), disparo);
          }
        }
      } else if (sobreLoQueSale.has(clave)) {
        // Sus textos se funden mientras pasan sobre lo que sale; las marcas siguen a la vista.
        for (const t of textosDe(el)) if (typeof t.animate === "function") alcanzar(t.animate(FUNDIDO_SOBRE_LO_QUE_SALE, { duration: DURACION_DE_VUELO_MS, easing: "linear" }), disparo);
      }
    } else if (llegada === "viaje" && !inicio) {
      const [dx, dy] = entradaDentroDeLaZona(entradaDe(clave), fin, ZONA.y + ZONA.h);
      const espera = Math.max(retrasoDeEntrada(orden, porPartes), retrasoPorCruce(fin, vuelos));
      alcanzar(
        el.animate([{ opacity: 0, transform: `translate(${dx}px, ${dy}px)` }, { opacity: 1, transform: "none" }], {
          duration: DURACION_DE_VUELO_MS,
          delay: espera,
          easing: CURVA_DE_VUELO,
          fill: "backwards",
        }),
        disparo,
      );
      orden += 1;
    }
  }
  return despues;
}
