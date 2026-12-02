// Libro de barrido › hoja Incidencias: editable, se llena en campo; la app solo la siembra con sus
// columnas. La vista es el dibujo de la hoja vacía (role="img").
//
// Contrato de Superficie: el dibujo es dueño de su desplazamiento horizontal; sus celdas no son superficies
// y van exentas del runner (`data-qa-geometry-exento`).

import type { CSSProperties } from "react";

export const COLUMNAS_DE_INCIDENCIAS = ["Código", "Detalle", "Encargado", "Fecha"] as const;
const FILAS = 3;

export function HojaIncidencias() {
  return (
    <div className="rec-tel-libro-hoja-cuerpo">
      <p className="rec-terr-nota">Lo que pasa en el barrido y no cabe en una fila. Se llena en campo.</p>
      <figure className="rec-tel-libro-figura">
        <div
          className="rec-tel-libro-hoja-vista rec-tel-libro-incidencias"
          role="img"
          aria-label="Hoja Incidencias: columnas Código, Detalle, Encargado y Fecha"
          style={{ "--rec-tel-libro-cols": COLUMNAS_DE_INCIDENCIAS.length } as CSSProperties}
          data-qa-geometry-exento="dibujo de la hoja Incidencias"
        >
          {COLUMNAS_DE_INCIDENCIAS.map((c) => <span key={c} className="rec-tel-libro-cabeza" data-grupo="incidencias">{c}</span>)}
          {Array.from({ length: FILAS }, (_, i) => COLUMNAS_DE_INCIDENCIAS.map((c) => <span key={`${i}-${c}`} className="rec-tel-libro-celda" />))}
        </div>
      </figure>
    </div>
  );
}
