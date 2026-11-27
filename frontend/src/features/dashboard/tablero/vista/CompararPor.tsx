/**
 * "Comparar por" del lector, junto a los filtros (Vista previa): una lista corta con las preguntas que se ofrecen
 * (`compararEnLaPagina.ts`, `preguntasDeComparar`) y "Sin comparar". La pregunta elegida la guarda quien monta, en la
 * dirección (`comparar=`), para que una vista comparada se pueda enlazar. La misma forma que el desplegable de un filtro.
 *
 * Una pregunta que ya filtra la página no se puede elegir: cada grupo tendría una sola opción de ella.
 *
 * Sin store.
 */

import { useId } from "react";
import type { FiltroActivo } from "../modelo/contratoVista";
import type { PreguntaDeComparar } from "./compararEnLaPagina";

export type CompararPorProps = {
  preguntas: readonly PreguntaDeComparar[];
  elegida: string | null;
  filtro: FiltroActivo;
  alElegir: (variable: string | null) => void;
};

export const CAUSA_FILTRADA = "Para comparar por esta pregunta quita su filtro";

export function CompararPor({ preguntas, elegida, filtro, alElegir }: CompararPorProps) {
  const id = useId();
  if (!preguntas.length) return null;
  return (
    <div className={`tb-filtro tb-comparar-por${elegida ? " is-activo" : ""}`} data-forma="desplegable">
      <label className="tb-filtro-rot" htmlFor={id}>
        Comparar por
      </label>
      <span className="tb-desplegable">
        <select id={id} value={elegida ?? ""} onChange={(e) => alElegir(e.target.value || null)}>
          <option value="">Sin comparar</option>
          {preguntas.map((p) => {
            const filtrada = filtro.some((f) => f.variable === p.variable) && p.variable !== elegida;
            return (
              <option key={p.variable} value={p.variable} disabled={filtrada} title={filtrada ? CAUSA_FILTRADA : undefined}>
                {p.rotulo}
              </option>
            );
          })}
        </select>
      </span>
    </div>
  );
}
