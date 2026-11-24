/**
 * El id de una escena viva (lo que se responde sobre una escena del guion mientras se presenta): el del guion, un separador
 * y la versión de lo hecho. Archivo puro, sin dependencias: lo lee también el escenario.
 */

/** Separador del id de la escena viva. */
export const MARCA_DE_ESCENA_VIVA = "~vivo";

/** El id de la escena del guion detrás de una escena viva. */
export const escenaDelGuion = (id: string): string => (id.includes(MARCA_DE_ESCENA_VIVA) ? id.slice(0, id.indexOf(MARCA_DE_ESCENA_VIVA)) : id);
