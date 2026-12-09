/**
 * Columnas de una fila de cifras: todas en una fila si caben; si no, filas parejas (4 en 2 y 2, 5 en 3 y 2, 6 en 3 y 3)
 * y nunca una sola cifra colgando en la última fila (en una caja que no da para eso, una cifra por fila). Antes la
 * rejilla repartía las que entraran (`auto-fit`) y con cuatro dejaba tres arriba y una abajo.
 *
 * `cabe`: cuántas cifras entran a lo ancho con su ancho mínimo. Archivo puro: lo prueba `columnasDeLaFila.test.ts`.
 */

/** Ancho mínimo de cada cifra de la fila, en px (el de `.tb-cifras` en `bloques.css`). */
export const ANCHO_MINIMO_DE_CIFRA = 132;

/** Cuántas cifras de `ANCHO_MINIMO_DE_CIFRA` entran en `ancho` px (al menos una). */
export const cifrasQueCaben = (ancho: number): number => Math.max(1, Math.floor(ancho / ANCHO_MINIMO_DE_CIFRA));

export function columnasDeLaFila(n: number, cabe: number): number {
  if (n <= 1 || cabe <= 1) return 1;
  if (cabe >= n) return n;
  for (let filas = Math.ceil(n / cabe); filas <= n; filas++) {
    const columnas = Math.ceil(n / filas);
    if (columnas > cabe) continue;
    if (columnas === 1 || n % columnas !== 1) return columnas;
  }
  return 1;
}

/** Ancho mínimo de cada cifra cuando la fila se aprieta (teléfono, celda angosta): número más chico, menos aire. */
export const ANCHO_COMPACTO_DE_CIFRA = 100;

/**
 * Columnas de la fila para un ancho en px y si van apretadas. Cuando `columnasDeLaFila` dejaría una cifra por fila
 * (hasta tres cifras que no entran a 132 px), la caja del bloque no crece con ellas y las de abajo se cortaban: en un
 * teléfono, "El estudio en cifras" mostraba solo la primera. Si entran a 100 px, van todas en una fila, apretadas.
 */
export function columnasEnLaFila(n: number, ancho: number, filasQueCaben = Infinity): { columnas: number; compacta: boolean } {
  const columnas = columnasDeLaFila(n, cifrasQueCaben(ancho));
  const entranApretadas = n > 1 && Math.floor(ancho / ANCHO_COMPACTO_DE_CIFRA) >= n;
  if (columnas === 1 && n <= 3 && entranApretadas) return { columnas: n, compacta: true };
  // En varias filas que la celda no deja ver (una fila de 6 cifras en un bloque de 6 por 3 mostraba 3 y escondía el
  // resto sin aviso, tanda 10 del 2026-12-09): todas en una fila apretada, si entran a 100 px.
  if (Math.ceil(n / columnas) > filasQueCaben && entranApretadas) return { columnas: n, compacta: true };
  return { columnas, compacta: false };
}

/**
 * Cuántas cifras quedan fuera de la vista con `columnas` por fila y `filasQueCaben` filas: las de las filas que la celda
 * recorta salen enteras y el cuerpo dice "y N más", como las barras (`BarrasEnLaCelda.ts`). Al menos una fila queda.
 */
export function cifrasFuera(n: number, columnas: number, filasQueCaben: number): number {
  if (!Number.isFinite(filasQueCaben)) return 0;
  return Math.max(0, n - Math.max(1, Math.floor(filasQueCaben)) * Math.max(1, columnas));
}
