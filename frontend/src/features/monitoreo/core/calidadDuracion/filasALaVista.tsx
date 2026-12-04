import { useState, type ReactNode } from "react";

import { formatoDecimal } from "../../../../lib/formatoNumero";

/** Filas a la vista en las listas de casos antes de "Ver las N". */
export const FILAS_DE_LISTA = 8;

/**
 * Las primeras filas de una lista larga y el botón que muestra el resto. `siempre` fuerza la lista entera (por
 * ejemplo, cuando el caso en foco está más abajo del corte).
 */
export function useFilasALaVista<T>(filas: T[], { siempre = false, femenino = true }: { siempre?: boolean; femenino?: boolean } = {}): {
  visibles: T[]; boton: ReactNode;
} {
  const [todas, setTodas] = useState(false);
  if (filas.length <= FILAS_DE_LISTA || siempre) return { visibles: filas, boton: null };
  const articulo = femenino ? "las" : "los";
  return {
    visibles: todas ? filas : filas.slice(0, FILAS_DE_LISTA),
    boton: (
      <button type="button" className="mon-cdur-ver-todos" data-estilo-propio="" onClick={() => setTodas((valor) => !valor)}>
        {todas ? `Ver ${articulo} primer${femenino ? "as" : "os"} ${FILAS_DE_LISTA}` : `Ver ${articulo} ${formatoDecimal(filas.length, 0)}`}
      </button>
    ),
  };
}
