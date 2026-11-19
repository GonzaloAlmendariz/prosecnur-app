// G6 (2026-11-19): mientras se arrastra una lámina en la Vista general, las dos tarjetas a los lados de la marca de
// destino se apartan unos píxeles (`--pulso-f6-vg-aparta`, vistaGeneral.css) para abrir el hueco donde caerá. El plan no
// se reordena durante el arrastre: solo se mueven con transform. Pura: lo que decide la marca en el hueco y lo que
// necesita el FLIP para partir de donde cada tarjeta se ve.

import type { Punto } from "./flip";

/**
 * Hasta dónde, a cada lado de la tarjeta marcada, el hueco sigue siendo de esa marca: el gap de la grilla (12 px) más lo
 * que se apartan las dos vecinas (8 px cada una), con holgura. Sin esto, el puntero que cae en el hueco recién abierto
 * mandaba la marca al final de la fila, las tarjetas volvían a su sitio y la marca volvía a la tarjeta: parpadeo.
 */
export const MARGEN_HUECO_PX = 32;

type Caja = { left: number; right: number; top: number; bottom: number };

/** El puntero está en el hueco junto a la tarjeta marcada (a su lado y a su altura): la marca no cambia. */
export function conservaMarcaEnHueco(caja: Caja, x: number, y: number, margen: number = MARGEN_HUECO_PX): boolean {
  return y >= caja.top && y <= caja.bottom && x >= caja.left - margen && x <= caja.right + margen;
}

/**
 * La traslación de un `transform` computado (`none`, `matrix(...)` o `matrix3d(...)`): lo que una tarjeta está corrida
 * de su sitio de layout en este instante, por la transición de apartarse o por un FLIP en curso.
 */
export function traslacionDeTransform(valor: string): Punto {
  const m = /^matrix(3d)?\(([^)]*)\)$/.exec(valor.trim());
  if (!m) return { x: 0, y: 0 };
  const n = m[2]!.split(",").map((v) => Number(v.trim()));
  const [x, y] = m[1] ? [n[12], n[13]] : [n[4], n[5]];
  return { x: Number.isFinite(x) ? x! : 0, y: Number.isFinite(y) ? y! : 0 };
}
