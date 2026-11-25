/**
 * La letra con que quedó cada gráfico en su último ajuste, para que el vuelo siguiente salga de ella (prototipo aprobado,
 * `escenario.js`: la transición de `font-size` de cada bloque). Sin esto el bloque que sigue saltaba a su letra final antes
 * de moverse y el reacomodo no se leía como el mismo gráfico (inventario del 2026-11-25, 1.1).
 *
 * El ajuste (`ajustarEscena`) la anota en el lugar del bloque (`data-letra`, `data-letra-rotulo`): React no toca esos
 * atributos, así que al cambiar de escena todavía dicen la letra que se veía, aunque React ya haya puesto otra escala.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

const ROTULO = ":scope > .tb-esc-bloque-cab > .tb-esc-rot";

/** Anota la letra del dibujo (`--lam-zoom`) y la del rótulo de cada bloque de la escena. Mide sin animaciones en curso. */
export function anotarLetras(raiz: HTMLElement): void {
  raiz.querySelectorAll<HTMLElement>(".tb-esc-bloque[data-esc-clave]").forEach((slot) => {
    const z = Number.parseFloat(slot.querySelector<HTMLElement>(".tb-lam-bloque")?.style.getPropertyValue("--lam-zoom") ?? "");
    if (Number.isFinite(z) && z > 0) slot.dataset.letra = String(z);
    else delete slot.dataset.letra;
    const rot = slot.querySelector<HTMLElement>(ROTULO);
    const r = rot ? Number.parseFloat(getComputedStyle(rot).fontSize) : Number.NaN;
    if (Number.isFinite(r) && r > 0) slot.dataset.letraRotulo = String(r);
    else delete slot.dataset.letraRotulo;
  });
}

/** Las letras anotadas, por la clave de cada bloque. */
export function letrasAnotadas(raiz: HTMLElement): { letras: Map<string, number>; rotulos: Map<string, number> } {
  const letras = new Map<string, number>();
  const rotulos = new Map<string, number>();
  raiz.querySelectorAll<HTMLElement>(".tb-esc-bloque[data-esc-clave]").forEach((slot) => {
    const clave = slot.dataset.escClave ?? "";
    const z = Number(slot.dataset.letra);
    if (slot.dataset.letra && Number.isFinite(z)) letras.set(clave, z);
    const r = Number(slot.dataset.letraRotulo);
    if (slot.dataset.letraRotulo && Number.isFinite(r)) rotulos.set(clave, r);
  });
  return { letras, rotulos };
}
