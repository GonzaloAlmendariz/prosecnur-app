// Reparto de las tarjetas del Home en filas (M1, 18 nov 2026).
//
// Las columnas se eligen para que la última fila quede llena. Si ninguna cantidad lo logra, la última fila
// reparte todo el ancho entre sus tarjetas (5 = 3 + 2, 7 = 4 + 3): nunca queda una celda vacía. El marco
// depende del ancho disponible y del alto de la ventana (C2), no sólo de cuántos módulos hay.

/** Ancho mínimo legible de una tarjeta en el régimen normal. */
export const ANCHO_MIN_TARJETA = 280;
/** En ventana baja, una sola fila se acepta con tarjetas algo más angostas. */
export const ANCHO_MIN_TARJETA_UNA_FILA = 230;
/** Alto de ventana desde el que el Home se considera bajo (1024×600 y similares). */
export const ALTO_VENTANA_BAJA = 640;
/** Nunca más de cuatro columnas: más angostas, la cifra y el pie no caben. */
export const MAX_COLUMNAS = 4;
/** Hasta cuántas tarjetas se intenta la fila única en ventana baja. */
export const MAX_TARJETAS_UNA_FILA = 4;

export const SEPARACION_REJILLA = 14;
export const SEPARACION_REJILLA_BAJA = 10;

export type DisposicionRejilla = {
  /** Columnas de las filas completas. */
  columnas: number;
  /** Tarjetas por fila, de arriba abajo. */
  filas: number[];
};

export type MedidasRejilla = {
  tarjetas: number;
  /** Ancho útil de la rejilla en px; 0 o negativo cuando todavía no se midió. */
  ancho: number;
  /** Alto de la ventana en px; 0 o negativo cuando no se conoce. */
  altoVentana: number;
};

export function esVentanaBaja(altoVentana: number): boolean {
  return altoVentana > 0 && altoVentana <= ALTO_VENTANA_BAJA;
}

export function separacionRejilla(altoVentana: number): number {
  return esVentanaBaja(altoVentana) ? SEPARACION_REJILLA_BAJA : SEPARACION_REJILLA;
}

/** Cuántas tarjetas de `minimo` px caben en `ancho`, con la separación entre ellas. */
function columnasQueCaben(ancho: number, minimo: number, separacion: number): number {
  if (!(ancho > 0)) return MAX_COLUMNAS;
  return Math.max(1, Math.floor((ancho + separacion) / (minimo + separacion)));
}

function repartir(tarjetas: number, columnas: number): number[] {
  const filas: number[] = [];
  let quedan = tarjetas;
  while (quedan > 0) {
    filas.push(Math.min(columnas, quedan));
    quedan -= columnas;
  }
  return filas;
}

export function disponerRejilla({ tarjetas, ancho, altoVentana }: MedidasRejilla): DisposicionRejilla {
  const n = Math.max(0, Math.floor(tarjetas));
  if (n === 0) return { columnas: 1, filas: [] };
  const separacion = separacionRejilla(altoVentana);

  // Ventana baja: con pocas tarjetas, una sola fila si cada una conserva un ancho legible.
  if (
    esVentanaBaja(altoVentana)
    && n <= MAX_TARJETAS_UNA_FILA
    && columnasQueCaben(ancho, ANCHO_MIN_TARJETA_UNA_FILA, separacion) >= n
  ) {
    return { columnas: n, filas: [n] };
  }

  const tope = Math.min(MAX_COLUMNAS, n, columnasQueCaben(ancho, ANCHO_MIN_TARJETA, separacion));
  if (tope <= 1) return { columnas: 1, filas: repartir(n, 1) };

  // La mayor cantidad de columnas que deja la última fila llena.
  for (let columnas = tope; columnas >= 2; columnas -= 1) {
    if (n % columnas === 0) return { columnas, filas: repartir(n, columnas) };
  }

  // Ninguna la llena: la que deja la última fila más poblada respecto de las demás (3 + 2 antes que 4 + 1).
  let mejor = tope;
  let mejorLlenado = -1;
  for (let columnas = tope; columnas >= 2; columnas -= 1) {
    const llenado = (n % columnas) / columnas;
    if (llenado > mejorLlenado) {
      mejor = columnas;
      mejorLlenado = llenado;
    }
  }
  return { columnas: mejor, filas: repartir(n, mejor) };
}
