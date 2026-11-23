/**
 * Celda fantasma del lienzo: la guía de dónde caerá el bloque de la pregunta que se arrastra desde la biblioteca.
 * Ocupa en la rejilla las columnas y filas exactas que tendrá el bloque al soltar (`useDestinoDeArrastre`).
 */

import type { Posicion } from "../../modelo/tipos";

export function CeldaFantasma({ guia }: { guia: Posicion | null }) {
  if (!guia) return null;
  return (
    <div
      className="tablero-celda-fantasma"
      aria-hidden="true"
      data-col={guia.col}
      data-fila={guia.fila}
      style={{ gridColumn: `${guia.col + 1} / span ${guia.ancho}`, gridRow: `${guia.fila + 1} / span ${guia.alto}` }}
    />
  );
}
