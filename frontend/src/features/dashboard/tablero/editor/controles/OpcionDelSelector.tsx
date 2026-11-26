/**
 * Una opción de la lista de `SelectorDePregunta`. Va aparte y con `memo`: mover el cursor por una lista de cientos de
 * preguntas vuelve a pintar la opción que deja de estar activa y la que pasa a estarlo, no todas.
 */

import { memo } from "react";
import { Check } from "../../../../../vendor/lucide-react";
import { IconoDeTipo } from "./IconoDeTipo";
import type { OpcionDePregunta } from "./modeloSelector";

export type OpcionDelSelectorProps = {
  id: string;
  indice: number;
  opcion: OpcionDePregunta;
  activa: boolean;
  elegida: boolean;
  /** Estables entre renders de la lista. */
  alApuntar: (indice: number) => void;
  alElegir: (opcion: OpcionDePregunta) => void;
};

export const OpcionDelSelector = memo(function OpcionDelSelector({ id, indice, opcion, activa, elegida, alApuntar, alElegir }: OpcionDelSelectorProps) {
  return (
    <li
      id={id}
      role="option"
      aria-selected={elegida}
      aria-disabled={opcion.causa ? true : undefined}
      data-indice={indice}
      data-activa={activa ? "" : undefined}
      className="tablero-selpreg-opcion"
      onMouseDown={(e) => e.preventDefault()}
      onMouseMove={() => {
        if (!activa && !opcion.causa) alApuntar(indice);
      }}
      onClick={() => alElegir(opcion)}
    >
      {opcion.tipo ? <IconoDeTipo tipo={opcion.tipo} /> : null}
      <span className="tablero-selpreg-textos">
        <span className="tablero-selpreg-rotulo">{opcion.enunciado ?? opcion.rotulo}</span>
        {opcion.causa ? (
          <span className="tablero-selpreg-causa">{opcion.causa}</span>
        ) : opcion.detalle ? (
          <span className="tablero-selpreg-causa">{opcion.detalle}</span>
        ) : null}
      </span>
      <Check className="tablero-selpreg-marca" size={14} aria-hidden="true" />
    </li>
  );
});
