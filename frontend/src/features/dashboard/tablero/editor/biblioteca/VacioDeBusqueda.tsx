/**
 * La búsqueda de la biblioteca que no encuentra nada (prototipo aprobado, `22-v15-maq-entrada-vacio-biblioteca`):
 * dice qué se buscó y ofrece las dos salidas, borrar la búsqueda o buscar lo mismo en la otra pestaña. Va en columna
 * y centrado, con el estado vacío del kit: en una columna de 248 px la variante en fila dejaba el texto sin ancho.
 */

import type { ReactNode } from "react";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { SearchX, X } from "../../../../../vendor/lucide-react";

export type VacioDeBusquedaProps = {
  titulo: string;
  descripcion?: string;
  alBorrar?: () => void;
  /** La otra pestaña: su rótulo, su ícono y qué hacer. */
  otra?: { rotulo: string; icono: ReactNode; alIr: () => void };
};

export function VacioDeBusqueda({ titulo, descripcion, alBorrar, otra }: VacioDeBusquedaProps) {
  return (
    <EstadoVacio
      tamano="normal"
      className="tablero-bib-vacio"
      icono={<SearchX size={18} />}
      titulo={titulo}
      descripcion={descripcion}
      accion={
        alBorrar || otra ? (
          <span className="tablero-bib-vacio-acciones">
            {alBorrar ? (
              <PulsoButton size="sm" variant="secondary" onClick={alBorrar}>
                <X size={14} aria-hidden="true" />
                Borrar búsqueda
              </PulsoButton>
            ) : null}
            {otra ? (
              <PulsoButton size="sm" variant="secondary" onClick={otra.alIr}>
                {otra.icono}
                {otra.rotulo}
              </PulsoButton>
            ) : null}
          </span>
        ) : null
      }
    />
  );
}
