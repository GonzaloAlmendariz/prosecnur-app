import * as formatoFecha from "../../../../lib/formatoFecha";

/** "1 nov 2026, 10:00" en hora local; null sin fecha o con una que no se lee. */
export function fechaDelSorteo(iso: string | null | undefined): string | null {
  return formatoFecha.fechaYHora(iso) || null;
}
