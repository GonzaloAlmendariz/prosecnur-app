/**
 * Z16 (b): la ficha que no cupo arriba ni abajo de su distrito busca sitio también a los costados.
 *
 * `elegirRotulos` corre una ficha sólo en vertical, para que no termine señalando al vecino. A 1024 con el cajón de
 * Selección abierto la franja libre mide unos 90 px: dos fichas se reparten la vertical y la tercera ("San Martín de
 * Porres", antes Ate) se quedaba sin ficha aunque su punto estuviera a la vista. Aquí se prueba una rejilla de
 * posiciones dentro de la franja libre y del ancho del lienzo y gana la más cercana a su punto que no pise otra ficha
 * ni tape el punto de ningún distrito (tampoco el suyo). La guía va del punto al borde más cercano de la ficha.
 */

export type FichaPorRescatar = { clave: string; x: number; y: number; w: number; h: number };
export type CajaPuesta = { x: number; y: number; w: number; h: number };
export type FichaRescatada = { clave: string; x: number; y: number; guia: [number, number] };

const PASO_X = 8;
const PASO_Y = 4;

const seTocan = (a: CajaPuesta, b: CajaPuesta, aire: number) =>
  Math.abs(a.x - b.x) * 2 < a.w + b.w + aire * 2 && Math.abs(a.y - b.y) * 2 < a.h + b.h + aire * 2;

/** El punto del borde de la ficha más cercano al punto del distrito: donde termina la guía. */
export function finDeGuia(px: number, py: number, f: CajaPuesta): [number, number] {
  const gx = Math.min(Math.max(px, f.x - f.w / 2), f.x + f.w / 2);
  const gy = Math.min(Math.max(py, f.y - f.h / 2), f.y + f.h / 2);
  return [gx, gy];
}

export function rescatarFichas(
  faltan: readonly FichaPorRescatar[],
  ocupadas: readonly CajaPuesta[],
  /** Los puntos de todos los distritos a la vista: ninguna ficha rescatada tapa uno. */
  puntos: readonly { x: number; y: number }[],
  ancho: number,
  limites: { arriba: number; abajo: number },
  margen = 4,
  borde = 14,
  holgura = 10,
): FichaRescatada[] {
  const puestas: CajaPuesta[] = [...ocupadas];
  const salida: FichaRescatada[] = [];
  for (const f of faltan) {
    const xMin = borde + f.w / 2, xMax = ancho - borde - f.w / 2;
    const yMin = limites.arriba + f.h / 2, yMax = limites.abajo - f.h / 2;
    if (xMin > xMax || yMin > yMax) continue;
    let mejor: { x: number; y: number; d: number } | null = null;
    for (let y = yMin; y <= yMax + 0.01; y += PASO_Y) {
      for (let x = xMin; x <= xMax + 0.01; x += PASO_X) {
        const d = (x - f.x) ** 2 + (y - f.y) ** 2;
        if (mejor && d >= mejor.d) continue;
        const caja = { x, y, w: f.w, h: f.h };
        if (puestas.some((p) => seTocan(caja, p, margen))) continue;
        if (puntos.some((p) => Math.abs(p.x - x) * 2 < f.w + holgura && Math.abs(p.y - y) * 2 < f.h + holgura)) continue;
        mejor = { x, y, d };
      }
    }
    if (!mejor) continue;
    const caja = { x: mejor.x, y: mejor.y, w: f.w, h: f.h };
    puestas.push(caja);
    salida.push({ clave: f.clave, x: mejor.x, y: mejor.y, guia: finDeGuia(f.x, f.y, caja) });
  }
  return salida;
}
