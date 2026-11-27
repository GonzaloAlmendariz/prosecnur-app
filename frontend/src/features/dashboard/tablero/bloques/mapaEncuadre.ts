/**
 * Encuadre del mapa en su bloque (tercera pasada de los mapas, 2026-11-25): qué ancho toma el dibujo, cuántas filas de
 * la lista caben a su lado y dónde va el recuadro que amplía la zona densa del centro.
 *
 * - El dibujo toma el alto que le da su celda y, con la razón del territorio, el ancho que de verdad ocupa: la lista
 *   queda pegada a él y entre los dos no queda una franja muerta (a todo el ancho el dibujo ocupaba 350 por 400 de una
 *   caja de 1,398 por 480).
 * - La lista no estira el bloque: muestra las filas que caben, hasta 10, y las demás van en "Otras (N)".
 * - Recuadro de ampliación: cuando hay áreas con casos más chicas que un blanco que se pueda señalar, un segundo marco
 *   con su zona agrandada, unido al mapa por un contorno fino que marca qué zona amplía. Va en la esquina del lienzo
 *   que menos áreas del estudio tapa o, si ninguna está libre, a un lado del dibujo, que se corre para dejarle lugar.
 *
 * Todo es geometría del dibujo, en unidades del lienzo o en píxeles de pantalla; ninguna cifra se calcula aquí.
 * Puro: sin React. Lo prueba `mapaEncuadre.test.ts`.
 */

import type { Vista } from "../modelo/proyeccion";

/** Caja en unidades del lienzo. */
export type Caja = { x0: number; y0: number; x1: number; y1: number };

/** Blanco mínimo, en pantalla, para señalar y tocar un área: en el recuadro ninguna queda por debajo. */
export const BLANCO_PX = 24;
/** Lado mayor en pantalla por debajo del cual un área con casos no se lee en el mapa y pide el recuadro. */
export const LEGIBLE_PX = 16;
/** Radio en pantalla dentro del cual las áreas diminutas forman una zona densa (el centro de una ciudad). */
const RADIO_DE_ZONA_PX = 90;
/** Ancho mínimo de la lista al lado del dibujo y separación entre los dos, en px. */
export const LISTA_MINIMA_PX = 240;
export const SEPARACION_PX = 24;
/** Alto de una fila de la lista: mínimo y tope (con el aire que cabe, las filas crecen hasta el tope). */
export const FILA_MINIMA_PX = 30;
export const FILA_TOPE_PX = 46;
/** Alto del botón "Otras (N)" con su separación. */
export const OTRAS_PX = 36;

/** Razón ancho sobre alto de una vista, ya proyectada (equirrectangular corregida por la latitud media). */
export function razonDeLaVista(v: Vista): number {
  const kx = Math.cos((((v[1] + v[3]) / 2) * Math.PI) / 180);
  return Math.max(1e-6, ((v[2] - v[0]) * kx) / Math.max(1e-9, v[3] - v[1]));
}

/**
 * Ancho del dibujo al lado de la lista, en px: el que ocupa el territorio con el alto del lienzo (`alto`, sin la franja de
 * abajo), más lo que pida el recuadro (`extra`), sin dejar a la lista menos de su mínimo. `disponible`: el ancho del cuerpo.
 */
export function anchoDelDibujo(alto: number, franja: number, disponible: number, razon: number, extra = 0, listaMinima = LISTA_MINIMA_PX): number {
  const dibujo = Math.max(0, alto - franja) * razon + extra;
  const tope = Math.max(0, disponible - listaMinima - SEPARACION_PX);
  return Math.round(Math.max(Math.min(dibujo, tope), Math.min(tope, 160)));
}

/** Ancho mínimo de una lista compacta al lado de un territorio alto en un bloque angosto (la cifra bajo el nombre). */
export const LISTA_COMPACTA_PX = 150;
/** Alto mínimo de una fila de la lista compacta: el nombre y, debajo, la cifra. */
export const FILA_COMPACTA_PX = 38;

/**
 * ¿La lista va al lado del dibujo? Siempre con 520 px de cuerpo; más angosto, si con el alto que tendría el dibujo
 * (`altoAlLado`) queda lugar para una lista compacta: un territorio alto (Lima, el Perú) en media celda se lee mejor
 * con la lista al lado que achicado sobre ella. `null` si no hay medida.
 */
export function listaAlLado(ancho: number, altoAlLado: number, franja: number, razon: number): "ancha" | "compacta" | null {
  if (!(ancho > 0)) return null;
  if (ancho >= 520) return "ancha";
  return ancho - Math.max(0, altoAlLado - franja) * razon - SEPARACION_PX >= LISTA_COMPACTA_PX ? "compacta" : null;
}

/** Filas de la lista que caben en `alto` px: hasta `tope`, y si no caben todas, se descuenta el botón de las otras. */
export function filasQueCaben(alto: number, total: number, tope = 10, fila = FILA_MINIMA_PX): number {
  const n = Math.min(total, tope);
  if (!(alto > 0)) return n;
  if (n * fila <= alto && (n === total || n * fila + OTRAS_PX <= alto)) return n;
  return Math.max(1, Math.min(n, Math.floor((alto - OTRAS_PX) / fila)));
}

export type Recuadro = {
  /** Zona del mapa que se amplía, en unidades del lienzo (con el zoom inicial). */
  zona: Caja;
  /** Marco del recuadro en el lienzo. */
  marco: Caja;
  /** Factor de ampliación: un punto `x` de la zona va a `marco.x0 + (x - zona.x0) * k`. */
  k: number;
};

const ancho = (c: Caja) => c.x1 - c.x0;
const alto = (c: Caja) => c.y1 - c.y0;
const cruce = (a: Caja, b: Caja) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));

/**
 * Las áreas que no se pueden señalar: las que tienen casos y miden en pantalla menos que el blanco por su lado mayor.
 * `cajas` en unidades del lienzo; `unidad`, unidades del lienzo por px.
 */
export function areasDiminutas<T extends { caja: Caja }>(areas: readonly T[], unidad: number, legible = LEGIBLE_PX): T[] {
  return areas.filter((a) => Math.max(ancho(a.caja), alto(a.caja)) / Math.max(1e-9, unidad) < legible);
}

/**
 * La zona densa: el grupo más grande de áreas diminutas cercanas entre sí (a menos de `RADIO_DE_ZONA_PX` de una de
 * ellas). Las diminutas sueltas (un departamento chico en el otro extremo del país) no arrastran la zona: quedan en el
 * mapa con su blanco de 24 px.
 */
export function zonaDensa(diminutas: readonly Caja[], unidad: number): Caja[] {
  const centro = (c: Caja) => [(c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2] as const;
  const radio = RADIO_DE_ZONA_PX * unidad;
  let mejor: Caja[] = [];
  for (const d of diminutas) {
    const [x, y] = centro(d);
    const cerca = diminutas.filter((o) => {
      const [ox, oy] = centro(o);
      return Math.hypot(ox - x, oy - y) <= radio;
    });
    if (cerca.length > mejor.length) mejor = cerca;
  }
  return mejor;
}

/**
 * Lado mayor en pantalla por debajo del cual una pieza de un departamento partido pide el recuadro. Más alto que
 * `LEGIBLE_PX`: Lima Metropolitana en el mapa del Perú mide unos 18 px y se señala, pero no se ve su forma junto al resto
 * de Lima y el Callao.
 */
export const PIEZA_LEGIBLE_PX = 48;

/**
 * Piezas de un departamento partido (Lima Metropolitana y el resto de Lima) que van siempre al recuadro cuando alguna se
 * ve chica en el mapa: `piezas` son las áreas con `parteDe`, con su caja. Vacío si todas se ven grandes (un mapa de Lima
 * sola).
 */
export function piezasAlRecuadro<T extends { caja: Caja }>(piezas: readonly T[], unidad: number, legible = PIEZA_LEGIBLE_PX): T[] {
  return areasDiminutas(piezas, unidad, legible).length ? [...piezas] : [];
}

/**
 * El recuadro de ampliación: la zona que reúne las áreas diminutas, agrandada hasta que la más chica llegue al blanco
 * (sin pasar del 46 % del ancho ni de la mitad del alto del lienzo), en la esquina que menos áreas del estudio tapa.
 * Hace falta una zona densa: al menos dos áreas diminutas cerca una de otra.
 * `lienzo`: ancho y alto del lienzo en unidades; `franja`: lo que la escala ocupa abajo; `estudio`: cajas de las áreas
 * del estudio; `unidad`: unidades por px. `null` si no hay áreas diminutas.
 *
 * Si ninguna esquina queda libre (más de un cuarentavo del marco sobre áreas del estudio), `lateral` dice de qué lado del
 * dibujo hay que abrirle lugar y cuánto, en px: el mapa lo pide al ancho de su columna y corre el dibujo.
 */
export function recuadroDeAmpliacion(
  diminutas: readonly Caja[],
  estudio: readonly Caja[] | ((c: Caja) => number),
  lienzo: { w: number; h: number },
  franja: number,
  unidad: number,
  reservado: "izquierda" | "derecha" | null = null,
  reservadoPx: number | null = null,
  enEsquina = false,
  piezas: readonly Caja[] = [],
): (Recuadro & { lateral: { lado: "izquierda" | "derecha"; px: number } | null; tapa?: number }) | null {
  if (!diminutas.length && !piezas.length) return null;
  const u = Math.max(1e-9, unidad);
  let densa: Caja[];
  let chicas: Caja[];
  if (piezas.length) {
    // Un departamento partido va entero al recuadro, con las diminutas pegadas a él (el Callao junto a Lima); las demás
    // quedan en el mapa con su blanco.
    const radio = 12 * u;
    const x0 = Math.min(...piezas.map((c) => c.x0)) - radio;
    const y0 = Math.min(...piezas.map((c) => c.y0)) - radio;
    const x1 = Math.max(...piezas.map((c) => c.x1)) + radio;
    const y1 = Math.max(...piezas.map((c) => c.y1)) + radio;
    const cerca = diminutas.filter((c) => (c.x0 + c.x1) / 2 >= x0 && (c.x0 + c.x1) / 2 <= x1 && (c.y0 + c.y1) / 2 >= y0 && (c.y0 + c.y1) / 2 <= y1);
    densa = [...piezas, ...cerca];
    chicas = cerca.length ? cerca : [...piezas];
  } else {
    densa = zonaDensa(diminutas, u);
    chicas = densa;
    // Una sola área diminuta (el Callao en un mapa del país) no hace una zona densa: lleva su blanco de 24 px y su
    // rótulo, y un recuadro que solo la agranda a ella no aclara nada.
    if (densa.length < 2) return null;
  }
  const z0: Caja = {
    x0: Math.min(...densa.map((c) => c.x0)),
    y0: Math.min(...densa.map((c) => c.y0)),
    x1: Math.max(...densa.map((c) => c.x1)),
    y1: Math.max(...densa.map((c) => c.y1)),
  };
  // Un poco de aire alrededor y un lado mínimo: una sola área diminuta se ve con sus vecinas.
  const minimo = 60 * u;
  const cx = (z0.x0 + z0.x1) / 2;
  const cy = (z0.y0 + z0.y1) / 2;
  const w0 = Math.max(ancho(z0) + 16 * u, minimo);
  const h0 = Math.max(alto(z0) + 16 * u, minimo * 0.8);
  const zona: Caja = { x0: cx - w0 / 2, y0: cy - h0 / 2, x1: cx + w0 / 2, y1: cy + h0 / 2 };
  // La ampliación que lleva la más chica al blanco, acotada por el lugar que hay.
  const menor = Math.min(...chicas.map((c) => Math.max(ancho(c), alto(c))));
  const pedido = (BLANCO_PX * u) / Math.max(1e-9, menor);
  const m = 8 * u;
  const altoUtil = lienzo.h - franja - 2 * m;
  if (reservado !== null && reservadoPx !== null) {
    // Con un lado abierto, el recuadro toma esa columna: tan grande como quepa a lo alto y en lo abierto, a la altura de
    // su zona (las guías quedan casi horizontales), sin montarse sobre el dibujo.
    const anchoUtil = Math.max(40 * u, reservadoPx * u - 16 * u);
    // Sin pasar de cuatro veces: más, y la zona deja de reconocerse (una sola área diminuta llenaba el marco).
    const k = Math.max(1.4, Math.min(anchoUtil / w0, altoUtil / h0, 4));
    const mw = w0 * k;
    const mh = h0 * k;
    const x0 = reservado === "izquierda" ? m : lienzo.w - m - mw;
    const y0 = Math.min(Math.max(m, cy - mh / 2), lienzo.h - franja - m - mh);
    return { zona, marco: { x0, y0, x1: x0 + mw, y1: y0 + mh }, k, lateral: null };
  }
  const tope = Math.min((lienzo.w * 0.46) / w0, (altoUtil * 0.5) / h0);
  const k = Math.max(1.4, Math.min(pedido * 1.05, tope));
  const mw = w0 * k;
  const mh = h0 * k;
  const util = { x0: m, y0: m, x1: lienzo.w - m, y1: lienzo.h - franja - m };
  const esquinas: Caja[] = [
    { x0: util.x0, y0: util.y0, x1: util.x0 + mw, y1: util.y0 + mh },
    { x0: util.x0, y0: util.y1 - mh, x1: util.x0 + mw, y1: util.y1 },
    { x0: util.x1 - mw, y0: util.y0, x1: util.x1, y1: util.y0 + mh },
    { x0: util.x1 - mw, y0: util.y1 - mh, x1: util.x1, y1: util.y1 },
  ];
  // Parte del marco que tapa áreas del estudio: con sus contornos (`estudio` como función, el mar o el contexto quedan
  // libres) o, sin ellos, con sus cajas. Tapar la zona que se amplía cuenta doble.
  const area = mw * mh;
  const tapa = (c: Caja) => (typeof estudio === "function" ? estudio(c) : estudio.reduce((s, e) => s + cruce(c, e), 0) / area) + (2 * cruce(c, zona)) / area;
  const mejor = esquinas.map((c) => ({ c, t: tapa(c) })).sort((a, b) => a.t - b.t)[0];
  // Una esquina vale si casi no tapa áreas del estudio (un cuarentavo del marco). Si ninguna, el recuadro pide un lado del
  // dibujo, del lado contrario a su zona, con la ampliación que lleva la más chica al blanco, entre el triple y el
  // cuádruple, sin pasar del alto del lienzo. La que aun así no llega al blanco lleva el suyo de 24 px.
  // Sin lugar para abrir un lado (`enEsquina`), la esquina que menos tapa, aunque tape algo.
  if (mejor.t <= 1 / 40 || enEsquina) return { zona, marco: mejor.c, k, lateral: null, tapa: mejor.t };
  const kLado = Math.min(altoUtil / h0, 4, Math.max(pedido * 1.05, 3));
  return { zona, marco: mejor.c, k, lateral: { lado: zona.x0 + zona.x1 > lienzo.w ? "izquierda" : "derecha", px: Math.round((w0 * kLado) / u + 16) } };
}

/** Un punto de la zona, ya en el recuadro. */
/**
 * Parte del marco que puede tapar áreas del estudio cuando el recuadro no tiene lugar libre: más que esto y el recuadro
 * no se dibuja (taparía más de lo que aclara); las áreas diminutas quedan con su blanco de 24 px y en la lista.
 */
export const TAPA_MAXIMA = 0.12;

export const enElRecuadro = (r: Recuadro, x: number, y: number): { x: number; y: number } => ({ x: r.marco.x0 + (x - r.zona.x0) * r.k, y: r.marco.y0 + (y - r.zona.y0) * r.k });

/** ¿La caja cae dentro de la zona del recuadro? */
export const dentroDeLaZona = (r: Recuadro, c: Caja): boolean => c.x0 >= r.zona.x0 && c.x1 <= r.zona.x1 && c.y0 >= r.zona.y0 && c.y1 <= r.zona.y1;
