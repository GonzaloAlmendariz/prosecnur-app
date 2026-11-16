import { finDeGuia } from "../../../../hojasRuta/mapa/lienzo/rotulosRescate";
import { apilarRotulos, seTocanEnPantalla, type CajaEnPantalla } from "../lienzo/separar";

/**
 * Dónde va el rótulo de cada distrito en "Todo el campo": el nombre y su
 * píldora de UMP cerradas ("25 de 25 UMP"). Los rótulos miden lo mismo a
 * cualquier zoom, así que alejar la cámara no los hace caber: sólo encoge el
 * mapa. A 1024 x 600 seis distritos apilados (43 px cada uno) piden unos
 * 240 px y entre la miga y la leyenda quedan unos 215; Chorrillos terminaba
 * bajo la leyenda.
 *
 * Orden de intentos:
 * 1. apilados sobre su distrito, el nombre encima de la píldora, como
 *    siempre, si todos caben enteros en la zona libre;
 * 2. si no, en una línea (nombre y píldora lado a lado, 22 px de alto), cada
 *    uno sobre su distrito si queda libre;
 * 3. el que no cabe sobre su distrito va al lugar libre más cercano, a un
 *    lado, con una guía fina hasta su punto (como `rescatarFichas` de Hojas
 *    de ruta, con dos condiciones más, abajo).
 * Ningún rótulo toca a otro (4 px de aire como mínimo) ni sale de la zona.
 *
 * Una guía no cruza ningún otro rótulo y su punto (el ancla) queda a
 * `AIRE_DEL_ANCLA` px como mínimo de todo rótulo ajeno. A 1024 x 600 en
 * ACNURCG la guía de Los Olivos subía atravesando "San Juan de Lurigancho" y
 * su ancla quedaba 0.8 px bajo ese nombre: se leía como el punto de San Juan
 * de Lurigancho. Si un rótulo puesto sobre su distrito (paso 2) queda junto
 * al ancla de otro, ese rótulo deja su distrito y busca lugar con su propia
 * guía; si no hay lugar libre en toda la zona, queda junto a su distrito sin
 * guía.
 *
 * API:
 * - `ALTO_APILADO`, `ALTO_EN_LINEA`, `SEPARACION_EN_LINEA`: la geometría con
 *   que los dibuja `dibujarRotulosDelCampo`.
 * - `ubicarRotulosDelCampo(rotulos, ancho, zona)`: la caja de cada rótulo, su
 *   forma y, si se apartó de su distrito, la guía.
 */

/** Alto del rótulo apilado: el nombre (13 px) sobre la píldora de 22 px. */
export const ALTO_APILADO = 43;
/** El rótulo apilado va de y − 19 (arriba del nombre) a y + 24 (abajo de la píldora): su centro, y + 2.5. */
export const CENTRO_APILADO = 2.5;
/** Alto del rótulo en una línea: la píldora. */
export const ALTO_EN_LINEA = 22;
/** Entre el nombre y la píldora del rótulo en una línea. */
export const SEPARACION_EN_LINEA = 8;
/** Aire mínimo entre dos rótulos. */
export const AIRE_ENTRE_ROTULOS = 4;
/** Aire entre rótulos apilados, como antes. */
const AIRE_APILADO = 6;
/** Distancia mínima a los bordes laterales del lienzo. */
const MARGEN_LATERAL = 12;
/** Radio del punto donde nace una guía (`dibujarGuia`). */
export const RADIO_DEL_ANCLA = 2.5;
/** Aire mínimo entre el borde del ancla de una guía y un rótulo ajeno. */
export const AIRE_DEL_ANCLA = 6;
/** Aire entre una guía y los rótulos que no son el suyo. */
export const AIRE_DE_LA_GUIA = 2;
/** Paso de la rejilla de lugares libres, como en Hojas de ruta. */
const PASO_X = 8;
const PASO_Y = 4;

/** Un rótulo en pantalla: el punto de su distrito y los anchos medidos del nombre y de la píldora. */
export type RotuloPorUbicar = { clave: string; x: number; y: number; anchoNombre: number; anchoPildora: number };

export type FormaDeRotulo = "apilado" | "en-linea";

export type RotuloUbicado = {
  clave: string;
  forma: FormaDeRotulo;
  /** La caja que ocupa, esquina superior izquierda. */
  caja: CajaEnPantalla;
  /** Del punto del distrito al borde del rótulo, si se apartó de él. */
  guia: { desde: [number, number]; hasta: [number, number] } | null;
};

function anchoApilado(rotulo: RotuloPorUbicar): number {
  return Math.max(rotulo.anchoNombre, rotulo.anchoPildora);
}

export function anchoEnLinea(rotulo: RotuloPorUbicar): number {
  return rotulo.anchoNombre + SEPARACION_EN_LINEA + rotulo.anchoPildora;
}

function dentro(caja: CajaEnPantalla, ancho: number, zona: { arriba: number; abajo: number }): boolean {
  return caja.x >= MARGEN_LATERAL && caja.x + caja.w <= ancho - MARGEN_LATERAL && caja.y >= zona.arriba && caja.y + caja.h <= zona.abajo;
}

export function ubicarRotulosDelCampo(rotulos: readonly RotuloPorUbicar[], ancho: number, zona: { arriba: number; abajo: number }): RotuloUbicado[] {
  // 1. Apilados, como siempre, si todos caben.
  const centros = apilarRotulos(rotulos.map((r) => ({ x: r.x, y: r.y + CENTRO_APILADO, w: anchoApilado(r), h: ALTO_APILADO })), AIRE_APILADO);
  const apilados = rotulos.map((r, i): RotuloUbicado => {
    const w = anchoApilado(r);
    return { clave: r.clave, forma: "apilado", caja: { x: centros[i].x - w / 2, y: centros[i].y - ALTO_APILADO / 2, w, h: ALTO_APILADO }, guia: null };
  });
  if (apilados.every((r) => dentro(r.caja, ancho, zona))) return apilados;

  // 2 y 3. Si un rótulo sobre su distrito queda junto al punto de otro que se apartó del suyo (el ancla de su guía),
  // deja su distrito y se vuelve a ubicar todo. Cada vuelta aparta al menos un rótulo más de su distrito, así que
  // termina en tantas vueltas como distritos.
  const evitar = new Map<string, Array<{ x: number; y: number }>>();
  let vuelta = enLineaYRescate(rotulos, ancho, zona, evitar);
  for (let intento = 0; intento < rotulos.length; intento += 1) {
    let cambio = false;
    for (const apartado of rotulos) {
      if (vuelta.sobreSuDistrito.has(apartado.clave)) continue;
      for (const otro of vuelta.ubicados) {
        if (otro.clave === apartado.clave || !vuelta.sobreSuDistrito.has(otro.clave) || !anclaPegada(apartado.x, apartado.y, otro.caja)) continue;
        const lista = evitar.get(otro.clave) ?? [];
        if (lista.some((p) => p.x === apartado.x && p.y === apartado.y)) continue;
        evitar.set(otro.clave, [...lista, { x: apartado.x, y: apartado.y }]);
        cambio = true;
      }
    }
    if (!cambio) break;
    vuelta = enLineaYRescate(rotulos, ancho, zona, evitar);
  }
  return vuelta.ubicados;
}

/** ¿El ancla en (x, y) queda a menos de `AIRE_DEL_ANCLA` px de la caja? */
export function anclaPegada(x: number, y: number, caja: CajaEnPantalla): boolean {
  const dx = Math.max(caja.x - x, 0, x - (caja.x + caja.w));
  const dy = Math.max(caja.y - y, 0, y - (caja.y + caja.h));
  return Math.hypot(dx, dy) < RADIO_DEL_ANCLA + AIRE_DEL_ANCLA;
}

/** ¿El tramo de (x0, y0) a (x1, y1) entra en la caja agrandada `aire` px por lado? (Liang-Barsky) */
export function guiaCruzaCaja(x0: number, y0: number, x1: number, y1: number, caja: CajaEnPantalla, aire = AIRE_DE_LA_GUIA): boolean {
  const izq = caja.x - aire, der = caja.x + caja.w + aire, arr = caja.y - aire, aba = caja.y + caja.h + aire;
  const dx = x1 - x0, dy = y1 - y0;
  let t0 = 0, t1 = 1;
  const pares: Array<[number, number]> = [[-dx, x0 - izq], [dx, der - x0], [-dy, y0 - arr], [dy, aba - y0]];
  for (const [p, q] of pares) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    const r = q / p;
    if (p < 0) {
      if (r > t1) return false;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return false;
      if (r < t1) t1 = r;
    }
  }
  return t0 < t1;
}

function enLineaYRescate(
  rotulos: readonly RotuloPorUbicar[],
  ancho: number,
  zona: { arriba: number; abajo: number },
  evitar: ReadonlyMap<string, ReadonlyArray<{ x: number; y: number }>>,
): { ubicados: RotuloUbicado[]; sobreSuDistrito: Set<string> } {
  // 2. En una línea, sobre su distrito, de arriba abajo, si queda libre (y lejos de las anclas que debe evitar).
  const orden = rotulos.map((r, indice) => ({ r, indice })).sort((a, b) => a.r.y - b.r.y || a.r.x - b.r.x);
  const salida: Array<RotuloUbicado | null> = rotulos.map(() => null);
  const puestas: RotuloUbicado[] = [];
  const sobreSuDistrito = new Set<string>();
  const faltan: Array<{ r: RotuloPorUbicar; indice: number }> = [];
  for (const item of orden) {
    const w = anchoEnLinea(item.r);
    const caja = { x: item.r.x - w / 2, y: item.r.y - ALTO_EN_LINEA / 2, w, h: ALTO_EN_LINEA };
    const libre = dentro(caja, ancho, zona)
      && !puestas.some((otra) => seTocanEnPantalla(caja, otra.caja, AIRE_ENTRE_ROTULOS))
      && !(evitar.get(item.r.clave) ?? []).some((p) => anclaPegada(p.x, p.y, caja));
    if (libre) {
      const ubicado: RotuloUbicado = { clave: item.r.clave, forma: "en-linea", caja, guia: null };
      puestas.push(ubicado);
      salida[item.indice] = ubicado;
      sobreSuDistrito.add(item.r.clave);
    } else {
      faltan.push(item);
    }
  }

  // 3. Los demás, al lugar libre más cercano, con su guía; ninguna guía cruza un rótulo y ningún ancla queda pegada a uno.
  const puntos = rotulos.map((r) => ({ x: r.x, y: r.y }));
  for (const { r, indice } of faltan) {
    const w = anchoEnLinea(r);
    const h = ALTO_EN_LINEA;
    // Sin lugar para una guía limpia: el lugar libre más cercano a su distrito, sin guía; si tampoco, sobre él.
    const ubicado = lugarLibre(r, w, h, puestas, puntos, ancho, zona, true)
      ?? lugarLibre(r, w, h, puestas, puntos.filter((p) => p.x !== r.x || p.y !== r.y), ancho, zona, false)
      ?? {
        clave: r.clave,
        forma: "en-linea" as const,
        caja: {
          x: Math.max(MARGEN_LATERAL, Math.min(r.x - w / 2, ancho - MARGEN_LATERAL - w)),
          y: Math.max(zona.arriba, Math.min(r.y - h / 2, zona.abajo - h)),
          w,
          h,
        },
        guia: null,
      };
    puestas.push(ubicado);
    salida[indice] = ubicado;
  }
  return { ubicados: salida.filter((r): r is RotuloUbicado => r != null), sobreSuDistrito };
}

/**
 * El lugar libre más cercano a su distrito para un rótulo de `w x h`: no toca otro rótulo ni queda pegado a ninguno
 * de `puntos`. `conGuia`: además, su guía no cruza otro rótulo y ninguna guía puesta lo cruza. `null` si no hay.
 */
function lugarLibre(
  r: RotuloPorUbicar,
  w: number,
  h: number,
  puestas: readonly RotuloUbicado[],
  puntos: ReadonlyArray<{ x: number; y: number }>,
  ancho: number,
  zona: { arriba: number; abajo: number },
  conGuia: boolean,
): RotuloUbicado | null {
  const xMin = MARGEN_LATERAL + w / 2, xMax = ancho - MARGEN_LATERAL - w / 2;
  const yMin = zona.arriba + h / 2, yMax = zona.abajo - h / 2;
  if (xMin > xMax || yMin > yMax) return null;
  const candidatos: Array<{ x: number; y: number; d: number }> = [];
  for (let y = yMin; y <= yMax + 0.01; y += PASO_Y) {
    for (let x = xMin; x <= xMax + 0.01; x += PASO_X) candidatos.push({ x, y, d: (x - r.x) ** 2 + (y - r.y) ** 2 });
  }
  candidatos.sort((a, b) => a.d - b.d);
  for (const { x, y } of candidatos) {
    const caja = { x: x - w / 2, y: y - h / 2, w, h };
    if (puestas.some((otra) => seTocanEnPantalla(caja, otra.caja, AIRE_ENTRE_ROTULOS))) continue;
    // Ningún punto de distrito (tampoco el suyo) bajo el rótulo ni pegado a él.
    if (puntos.some((p) => anclaPegada(p.x, p.y, caja))) continue;
    if (!conGuia) {
      if (puestas.some((otra) => otra.guia && guiaCruzaCaja(otra.guia.desde[0], otra.guia.desde[1], otra.guia.hasta[0], otra.guia.hasta[1], caja))) continue;
      return { clave: r.clave, forma: "en-linea", caja, guia: null };
    }
    const hasta = finDeGuia(r.x, r.y, { x, y, w, h });
    // Su guía no cruza otro rótulo y las guías ya puestas no cruzan este.
    if (puestas.some((otra) => guiaCruzaCaja(r.x, r.y, hasta[0], hasta[1], otra.caja))) continue;
    if (puestas.some((otra) => otra.guia && guiaCruzaCaja(otra.guia.desde[0], otra.guia.desde[1], otra.guia.hasta[0], otra.guia.hasta[1], caja))) continue;
    return { clave: r.clave, forma: "en-linea", caja, guia: { desde: [r.x, r.y], hasta } };
  }
  return null;
}
