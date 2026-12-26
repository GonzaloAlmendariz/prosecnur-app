import * as formatoFecha from "../../../../lib/formatoFecha";

/** "22 nov 2026, 15:12": fecha y hora de una publicación. Vacío si la fecha no se puede leer. */
export function fechaDePublicacion(iso: string): string {
  return formatoFecha.fechaYHora(iso);
}
