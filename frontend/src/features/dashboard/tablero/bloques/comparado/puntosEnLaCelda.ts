/**
 * Puntos comparados en una celda de la página que se lee (Vista previa, visor publicado). Cada fila toma el alto de su
 * rótulo (dos líneas como mucho, `puntos.css`); si las filas no caben en el cuerpo del bloque, las de abajo salen enteras y
 * el cuerpo dice cuántas y cuáles ("y 2 más: Finanzas, Sociología"), como las barras sin comparar (`BarrasEnLaCelda.ts`).
 * Antes las filas se apretaban por debajo del alto de su rótulo y "Ciencia Política y Gobierno" se montaba sobre la fila
 * siguiente (Carrera comparada por Sexo, 2026-11-27).
 *
 * El cuerpo de la celda tiene un alto fijo: caben todas si el cuerpo no desborda. `--tb-filas-vistas` dice a la rejilla
 * cuántas filas reservar. No toca ninguna cifra: solo qué filas se ven. Mide por layout; en el DOM de pruebas no hay
 * geometría y nada se marca.
 */

import { cualesCaben, enPantallaCompleta } from "../BarrasEnLaCelda";

const FILAS = ":scope > .tb-puntos-fila";

/** Quita las marcas de una medida anterior. */
function limpiar(caja: HTMLElement, filas: readonly HTMLElement[], cuerpo: HTMLElement | null): void {
  for (const f of filas) f.removeAttribute("data-fuera");
  caja.style.removeProperty("--tb-filas-vistas");
  cuerpo?.removeAttribute("data-quedan");
  cuerpo?.removeAttribute("data-cuales");
}

/** Cuántas filas se ven de `total` si con `vistas` filas el cuerpo no desborda: la mayor, por búsqueda binaria. Al menos una. */
export function filasQueEntran(total: number, entra: (vistas: number) => boolean): number {
  if (total <= 0 || entra(total)) return Math.max(0, total);
  let vistas = 1;
  let desde = 1;
  let hasta = total - 1;
  while (desde <= hasta) {
    const medio = (desde + hasta) >> 1;
    if (entra(medio)) {
      vistas = medio;
      desde = medio + 1;
    } else {
      hasta = medio - 1;
    }
  }
  return vistas;
}

/** Deja fuera, enteras y desde abajo, las filas de los puntos que el cuerpo no puede mostrar. Devuelve cuántas salieron. */
export function dejarFueraLosPuntos(caja: HTMLElement): number {
  const cuerpo = caja.closest<HTMLElement>(".tb-bloque-cuerpo");
  const filas = [...caja.querySelectorAll<HTMLElement>(FILAS)];
  limpiar(caja, filas, cuerpo);
  if (!cuerpo || !filas.length || cuerpo.clientHeight <= 0 || enPantallaCompleta(caja)) return 0;
  const n = filas.length;
  const mostrar = (vistas: number) => {
    filas.forEach((f, i) => {
      if (i < vistas) f.removeAttribute("data-fuera");
      else f.dataset.fuera = "si";
    });
    caja.style.setProperty("--tb-filas-vistas", String(vistas));
    if (vistas < n) cuerpo.dataset.quedan = String(n - vistas);
    else cuerpo.removeAttribute("data-quedan");
  };
  const entra = (vistas: number) => {
    mostrar(vistas);
    return cuerpo.scrollHeight <= cuerpo.clientHeight + 1;
  };
  const vistas = filasQueEntran(n, entra);
  if (vistas >= n) {
    limpiar(caja, filas, cuerpo);
    return 0;
  }
  mostrar(vistas);
  const fuera = filas.slice(vistas).map((f) => f.querySelector(".tb-puntos-rot")?.textContent?.trim() ?? "");
  const cuales = cualesCaben(cuerpo, n - vistas, fuera);
  if (cuales) cuerpo.dataset.cuales = cuales;
  return n - vistas;
}
