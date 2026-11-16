/**
 * Geometría de pantalla del lienzo de Monitoreo: marcadores que se pisan,
 * zona de clic y flechas al borde. Todo en píxeles de pantalla, porque el
 * marcador mide lo mismo a cualquier zoom (≈ 24 px) y su zona de clic también.
 *
 * La zona de clic se resuelve aquí, ANTES que la manzana de abajo: en el mapa
 * anterior el clic sobre un número caía a veces en la manzana y no respondía.
 */

export type PuntoEnPantalla = { px: number; py: number };
export type PuntoSeparado<T extends PuntoEnPantalla> = T & { sx: number; sy: number };

/** Radio de la zona de clic de un marcador, en píxeles de pantalla. */
export const RADIO_DE_CLIC = 18;

/**
 * Los puntos que caen a menos de `minimo` px de uno ya puesto se abren en
 * espiral alrededor de su lugar real; quien dibuja traza una línea de vuelta.
 * El orden importa: el primero queda en su sitio. `fijas` son cajas que ya
 * están puestas (las píldoras de los grupos): un marcador abierto tampoco las
 * pisa, con su caja de `minimo` px de lado.
 */
export function separarEnEspiral<T extends PuntoEnPantalla>(puntos: readonly T[], minimo = 22, fijas: readonly CajaEnPantalla[] = []): PuntoSeparado<T>[] {
  const puestos: PuntoSeparado<T>[] = [];
  const mitad = minimo / 2;
  const choca = (x: number, y: number) => puestos.some((otro) => Math.hypot(otro.sx - x, otro.sy - y) < minimo)
    || fijas.some((caja) => seTocanEnPantalla({ x: x - mitad, y: y - mitad, w: minimo, h: minimo }, caja));
  for (const punto of puntos) {
    const nuevo: PuntoSeparado<T> = { ...punto, sx: punto.px, sy: punto.py };
    let paso = 0;
    while (paso < 40 && choca(nuevo.sx, nuevo.sy)) {
      paso += 1;
      const angulo = paso * 2.4;
      const radio = minimo * 0.75 * Math.sqrt(paso);
      nuevo.sx = punto.px + Math.cos(angulo) * radio;
      nuevo.sy = punto.py + Math.sin(angulo) * radio;
    }
    puestos.push(nuevo);
  }
  return puestos;
}

export type ObjetivoDeClic = { clave: string; x: number; y: number; r: number };

/**
 * El objetivo más cercano al puntero dentro de su radio, o `null`. Ante dos a
 * la misma distancia gana el último registrado, que es el que se dibujó encima.
 */
export function objetivoEn<T extends ObjetivoDeClic>(objetivos: readonly T[], x: number, y: number): T | null {
  let mejor: T | null = null;
  let distancia = Infinity;
  for (const objetivo of objetivos) {
    const d = Math.hypot(objetivo.x - x, objetivo.y - y);
    if (d <= objetivo.r && d <= distancia) {
      mejor = objetivo;
      distancia = d;
    }
  }
  return mejor;
}

/** Franjas del lienzo que tapan los flotantes (miga y controles arriba; leyenda, escala y zoom abajo). */
export type ReservaDeBordes = { arriba: number; abajo: number; lados: number };

export const RESERVA_DE_BORDES: ReservaDeBordes = { arriba: 60, abajo: 70, lados: 24 };

/**
 * Dónde va la flecha de un punto que quedó fuera de la vista: sobre el
 * rectángulo libre de flotantes, en la recta que va del centro al punto.
 * `null` si el punto se ve.
 */
export function flechaAlBorde(
  px: number,
  py: number,
  ancho: number,
  alto: number,
  reserva: ReservaDeBordes = RESERVA_DE_BORDES,
): { x: number; y: number; angulo: number } | null {
  const x0 = reserva.lados;
  const x1 = ancho - reserva.lados;
  const y0 = reserva.arriba;
  const y1 = alto - reserva.abajo;
  if (x1 <= x0 || y1 <= y0) return null;
  if (px >= 0 && px <= ancho && py >= 0 && py <= alto) return null;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const dx = px - cx;
  const dy = py - cy;
  if (dx === 0 && dy === 0) return null;
  const kx = dx === 0 ? Infinity : (dx > 0 ? x1 - cx : x0 - cx) / dx;
  const ky = dy === 0 ? Infinity : (dy > 0 ? y1 - cy : y0 - cy) / dy;
  const k = Math.min(kx, ky);
  return { x: cx + dx * k, y: cy + dy * k, angulo: Math.atan2(dy, dx) };
}

/**
 * La reserva de bordes con la franja de abajo MEDIDA: `libreAbajo` es hasta
 * dónde llega el mapa sin la leyenda, la escala ni el zoom encima (lo da el
 * lienzo en `util.libreAbajo`). Sin medida, la reserva fija.
 */
export function reservaMedida(alto: number, libreAbajo: number | undefined, base: ReservaDeBordes = RESERVA_DE_BORDES): ReservaDeBordes {
  if (libreAbajo == null || !Number.isFinite(libreAbajo) || libreAbajo <= 0 || libreAbajo > alto) return base;
  return { ...base, abajo: Math.max(12, alto - libreAbajo) };
}

/**
 * Como `flechaAlBorde`, pero un punto que cae bajo la miga, la leyenda o el
 * zoom también cuenta como fuera de la vista: se ve como flecha en la franja
 * libre en vez de quedar tapado por un flotante.
 */
export function flechaFueraDeLoLibre(
  px: number,
  py: number,
  ancho: number,
  alto: number,
  reserva: ReservaDeBordes = RESERVA_DE_BORDES,
): { x: number; y: number; angulo: number } | null {
  const x0 = reserva.lados;
  const x1 = ancho - reserva.lados;
  const y0 = reserva.arriba;
  const y1 = alto - reserva.abajo;
  if (x1 <= x0 || y1 <= y0) return null;
  if (px >= 0 && px <= ancho && py >= y0 && py <= y1) return null;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const dx = px - cx;
  const dy = py - cy;
  if (dx === 0 && dy === 0) return null;
  const kx = dx === 0 ? Infinity : (dx > 0 ? x1 - cx : x0 - cx) / dx;
  const ky = dy === 0 ? Infinity : (dy > 0 ? y1 - cy : y0 - cy) / dy;
  const k = Math.min(kx, ky, 1);
  return { x: cx + dx * k, y: cy + dy * k, angulo: Math.atan2(dy, dx) };
}

// ---------- Rótulos que no se pisan con marcadores ni entre sí ----------

/** Rectángulo en píxeles de pantalla: esquina superior izquierda, ancho y alto. */
export type CajaEnPantalla = { x: number; y: number; w: number; h: number };

/** Dos cajas se tocan si se cruzan, con `aire` píxeles de holgura. */
export function seTocanEnPantalla(a: CajaEnPantalla, b: CajaEnPantalla, aire = 0): boolean {
  return a.x < b.x + b.w + aire && b.x < a.x + a.w + aire && a.y < b.y + b.h + aire && b.y < a.y + a.h + aire;
}

/** La caja que ocupa una zona de clic (un marcador) en pantalla. */
export function cajaDeObjetivo(objetivo: ObjetivoDeClic): CajaEnPantalla {
  return { x: objetivo.x - objetivo.r, y: objetivo.y - objetivo.r, w: objetivo.r * 2, h: objetivo.r * 2 };
}

/**
 * Dónde va un rótulo de `w × h` centrado cerca de (x, y) sin tocar las cajas
 * ocupadas: primero en su lugar; si no, se aparta hacia arriba o hacia abajo
 * de a un alto de rótulo (lo más cerca primero) y, en último caso, a los
 * lados. Devuelve el centro; si ningún lugar está libre, el original.
 */
export function ubicarRotuloLibre(
  { x, y, w, h }: { x: number; y: number; w: number; h: number },
  ocupadas: readonly CajaEnPantalla[],
  aire = 3,
): { x: number; y: number; movido: boolean } {
  const salto = h + 4;
  const candidatos: Array<[number, number]> = [[0, 0]];
  for (let k = 1; k <= 4; k += 1) candidatos.push([0, -k * salto], [0, k * salto]);
  for (const lado of [-1, 1]) candidatos.push([lado * (w / 2 + 20), 0], [lado * (w / 2 + 20), -salto], [lado * (w / 2 + 20), salto]);
  for (const [dx, dy] of candidatos) {
    const caja = { x: x + dx - w / 2, y: y + dy - h / 2, w, h };
    if (!ocupadas.some((otra) => seTocanEnPantalla(caja, otra, aire))) return { x: x + dx, y: y + dy, movido: dx !== 0 || dy !== 0 };
  }
  return { x, y, movido: false };
}

/**
 * Como `ubicarRotuloLibre`, con histéresis: si el rótulo ya tenía un lugar
 * (`recordado`, su desplazamiento desde el ancla) y ese lugar sigue libre, se
 * queda ahí aunque el centro se haya liberado. Sólo vuelve a buscar cuando su
 * lugar queda tapado. Devuelve el centro y el desplazamiento para recordar.
 */
export function ubicarRotuloRecordado(
  rotulo: { x: number; y: number; w: number; h: number },
  ocupadas: readonly CajaEnPantalla[],
  recordado: { dx: number; dy: number } | null,
  aire = 3,
): { x: number; y: number; dx: number; dy: number } {
  const { x, y, w, h } = rotulo;
  if (recordado) {
    const caja = { x: x + recordado.dx - w / 2, y: y + recordado.dy - h / 2, w, h };
    if (!ocupadas.some((otra) => seTocanEnPantalla(caja, otra, aire))) return { x: x + recordado.dx, y: y + recordado.dy, dx: recordado.dx, dy: recordado.dy };
  }
  const puesto = ubicarRotuloLibre(rotulo, ocupadas, aire);
  return { x: puesto.x, y: puesto.y, dx: puesto.x - x, dy: puesto.y - y };
}

/**
 * Apila rótulos que se pisan: en orden de arriba abajo, el de más abajo baja
 * lo necesario para quedar bajo el que lo tapa, con `aire` píxeles entre los
 * dos. Cada caja es el centro (x, y) con su ancho y alto. Devuelve los centros
 * nuevos en el orden de entrada; el de más arriba nunca se mueve.
 */
export function apilarRotulos(cajas: ReadonlyArray<{ x: number; y: number; w: number; h: number }>, aire = 6): Array<{ x: number; y: number }> {
  const orden = cajas.map((caja, indice) => ({ ...caja, indice })).sort((a, b) => a.y - b.y || a.x - b.x);
  const puestas: typeof orden = [];
  for (const caja of orden) {
    const actual = { ...caja };
    // Bajar bajo uno puede hacerlo chocar con otro ya puesto más abajo: se repite hasta que no toque a nadie.
    for (let vuelta = 0; vuelta < puestas.length + 1; vuelta += 1) {
      const choca = puestas.find((otra) => Math.abs(actual.x - otra.x) < (actual.w + otra.w) / 2 + aire
        && Math.abs(actual.y - otra.y) < (actual.h + otra.h) / 2 + aire);
      if (!choca) break;
      actual.y = choca.y + (choca.h + actual.h) / 2 + aire;
    }
    puestas.push(actual);
  }
  const salida = cajas.map((caja) => ({ x: caja.x, y: caja.y }));
  for (const caja of puestas) salida[caja.indice] = { x: caja.x, y: caja.y };
  return salida;
}
