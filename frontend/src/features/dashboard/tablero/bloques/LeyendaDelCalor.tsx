/**
 * Leyenda del mapa de calor: los extremos de la escala que colorea las celdas, con la rampa entre ellos
 * (como la leyenda graduada del bloque Mapa). Los extremos son los de la escala del indicador, no los
 * valores observados: es la escala con que se pinta cada celda (`posicionEnEscala`). En porcentaje va de
 * 0 % a 100 %; en promedio, del menor al mayor código de la escala. No calcula nada.
 */

import type { CSSProperties } from "react";
import { formatoDecimal, ESPACIO_PORCENTAJE } from "../modelo/formato";
import type { EscalaDelIndicador } from "./indicador";

/** Los dos extremos escritos como se leen en las celdas, con la unidad que las celdas no repiten. */
export function extremosDelCalor(escala: EscalaDelIndicador): [string, string] {
  if (escala.tipo === "proporcion") return [`0${ESPACIO_PORCENTAJE}%`, `100${ESPACIO_PORCENTAJE}%`];
  const t = (x: number) => formatoDecimal(x, Number.isInteger(x) ? 0 : 1);
  return [t(escala.min), t(escala.max)];
}

export function LeyendaDelCalor({ escala, tono }: { escala: EscalaDelIndicador; tono: string | null }) {
  const [menor, mayor] = extremosDelCalor(escala);
  return (
    <ul className="tb-mapa-leyenda tb-calor-leyenda" aria-label="Escala de color" style={tono ? ({ "--tb-calor-tono": tono } as CSSProperties) : undefined}>
      <li className="tb-mapa-ley-escala">
        <span>{menor}</span>
        <i className="tb-calor-rampa" aria-hidden="true" />
        <span>{mayor}</span>
      </li>
    </ul>
  );
}
