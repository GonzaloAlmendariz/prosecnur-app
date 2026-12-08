/**
 * Rótulo de la agrupación que junta las opciones residuales (`_otros`, `TABLERO_AGRUPACION_OTROS` en R). Se llama "Otras
 * respuestas", como en el PPT, para que no se confunda con una opción del instrumento que se llama "Otro" u "Otros".
 *
 * Los tableros guardados antes llevan "Otros" en la etiqueta de la agrupación: se leen con el rótulo nuevo. Una etiqueta
 * distinta, escrita a mano, se respeta.
 *
 * Archivo puro: sin React.
 */

export const ID_AGRUPACION_OTRAS = "_otros";
export const ETIQUETA_OTRAS_RESPUESTAS = "Otras respuestas";

/** El rótulo con que se dibuja la agrupación residual, dada su etiqueta guardada. */
export function rotuloDeOtrasRespuestas(etiqueta: string | null | undefined): string {
  const t = (etiqueta ?? "").trim();
  return !t || t.toLocaleLowerCase("es") === "otros" ? ETIQUETA_OTRAS_RESPUESTAS : t;
}

/** La celda o agrupación con su rótulo de dibujo: solo cambia la agrupación residual. */
export function conRotuloDeOtrasRespuestas<T extends { codigo: string | null; etiqueta: string }>(c: T): T {
  if (c.codigo !== ID_AGRUPACION_OTRAS) return c;
  const etiqueta = rotuloDeOtrasRespuestas(c.etiqueta);
  return etiqueta === c.etiqueta ? c : { ...c, etiqueta };
}
