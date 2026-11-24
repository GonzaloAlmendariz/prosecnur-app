/**
 * El cuerpo de un gráfico en la escena: lo que se ve de él (su rótulo y su dibujo), no la caja entera que le da la
 * composición. Tocar el cuerpo lo pone en foco; el resto de la lámina queda libre para avanzar. También dice dónde van el
 * contorno y el botón "Foco".
 *
 * Mide por proporciones dentro de su propio lugar (el dibujo lleva su escala con `zoom`, que el layout no cuenta), así que
 * la escala del marco y el vuelo no importan. Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import type { Caja } from "./reparto";

/** Margen alrededor del cuerpo que también cuenta, en unidades de lámina. */
export const MARGEN_DEL_CUERPO = 12;

const VISIBLE = ":scope > .tb-esc-bloque-cab, :scope > .tb-lam-bloque > *";

/** El cuerpo del gráfico en pantalla, o `null` si no dibuja nada. */
export function rectDelCuerpo(slot: HTMLElement): { left: number; top: number; right: number; bottom: number } | null {
  const s = slot.getBoundingClientRect();
  const rs = [...slot.querySelectorAll<HTMLElement>(VISIBLE)].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
  if (!rs.length) return null;
  return { left: s.left, right: s.right, top: Math.max(s.top, Math.min(...rs.map((r) => r.top))), bottom: Math.min(s.bottom, Math.max(...rs.map((r) => r.bottom))) };
}

/** El cuerpo del gráfico dentro de su lugar, en unidades de lámina, o `null` si no dibuja nada. */
export function cuerpoDelGrafico(slot: HTMLElement): Caja | null {
  const c = rectDelCuerpo(slot);
  const s = slot.getBoundingClientRect();
  const k = s.height / (slot.offsetHeight || 1) || 1;
  return c ? { x: 0, y: (c.top - s.top) / k, w: slot.offsetWidth, h: (c.bottom - c.top) / k } : null;
}

/** Deja en cada gráfico enfocable dónde está su cuerpo, para su contorno y su botón. Se corre con los bloques ya ajustados. */
export function marcarCuerpos(raiz: HTMLElement): void {
  raiz.querySelectorAll<HTMLElement>(".tb-esc-bloque.is-enfocable").forEach((slot) => {
    const c = cuerpoDelGrafico(slot);
    slot.style.setProperty("--cuerpo-y", `${Math.round(c?.y ?? 0)}px`);
    slot.style.setProperty("--cuerpo-h", `${Math.round(c?.h ?? slot.offsetHeight)}px`);
  });
}
