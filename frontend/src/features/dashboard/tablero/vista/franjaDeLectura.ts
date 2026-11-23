/**
 * Franja de la ventana en que un apartado de la lectura pasa a ser el activo.
 *
 * Con el escenario al lado, es la franja central de la ventana (42 % arriba y abajo). Con el escenario arriba y fijo
 * (ventana angosta), el texto solo se ve bajo él: la franja es la parte central de ese tramo visible, para que el
 * apartado activo sea el que se está leyendo y no uno oculto tras el escenario.
 *
 * Archivo puro: sin React ni DOM.
 */

export const FRANJA_CENTRAL = "-42% 0px -42% 0px";

/** Menos alto que este bajo el escenario no da para leer: se vuelve a la franja central. */
const ALTO_MINIMO_DEL_TEXTO = 48;

/**
 * `altoDeVentana`: alto de la ventana en px. `finDelEscenario`: borde inferior del escenario fijo en la ventana, o
 * `null` cuando el escenario no está arriba del texto.
 */
export function franjaDeLectura(altoDeVentana: number, finDelEscenario: number | null): string {
  if (finDelEscenario === null || finDelEscenario <= 0) return FRANJA_CENTRAL;
  const visible = altoDeVentana - finDelEscenario;
  if (visible < ALTO_MINIMO_DEL_TEXTO) return FRANJA_CENTRAL;
  const margen = Math.round(visible * 0.4);
  return `-${Math.round(finDelEscenario) + margen}px 0px -${margen}px 0px`;
}
