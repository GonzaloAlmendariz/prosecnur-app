/**
 * Cambio de página con vista general (prototipo aprobado, `escenario.js`, `ir` y `vistaGeneral`): al pasar a una escena de
 * otra página, primero la página nueva entera, con los gráficos de la escena encendidos y los demás atenuados, y después
 * el vuelo a su encuadre. Orienta al público: ve de qué parte del tablero sale lo que viene. Con el movimiento reducido,
 * fundido (`vuelo.ts`, `llegadaEntre`).
 *
 * Puro. Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import type { Escena } from "../modelo/tipos";
import { DURACION_DEL_RECORRIDO_MS, PAUSA_EN_LA_VISTA_GENERAL_MS } from "./movimientoDelRecorrido";

/** Sufijo del id de la vista general de una escena: el escenario la trata como otra escena y vuela de ella al encuadre. */
export const MARCA_DE_VISTA_GENERAL = "~general";

/** Cuánto se ve la vista general antes del vuelo al encuadre: su propio vuelo y la pausa (1,280 ms). */
export const DURACION_DE_LA_VISTA_GENERAL_MS = DURACION_DEL_RECORRIDO_MS + PAUSA_EN_LA_VISTA_GENERAL_MS;

/**
 * La vista general de la página de una escena: la misma página y el mismo titular, sus gráficos encendidos y el resto de
 * la página atenuado; sin capa de presentación, opción resaltada ni tarjeta de diferencias (llegan con el encuadre).
 */
export function vistaGeneralDe(e: Escena): Escena {
  return {
    ...e,
    id: `${e.id}${MARCA_DE_VISTA_GENERAL}`,
    composicion: "pagina",
    division: null,
    apoyo: "",
    elementos: [],
    estado: { ...e.estado, resaltada: null, diferencias: null },
  };
}

export const esVistaGeneral = (id: string): boolean => id.endsWith(MARCA_DE_VISTA_GENERAL);
