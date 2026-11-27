/**
 * "Comparar por" del lector, dentro de la barra de filtros: las preguntas que se ofrecen (`compararEnLaPagina.ts`,
 * `preguntasDeComparar`) y "Sin comparar", con la misma forma plegable que un filtro (`OpcionesPlegables`). La pregunta
 * elegida la guarda quien monta, en la dirección (`comparar=`), para que una vista comparada se pueda enlazar.
 *
 * Una pregunta que ya filtra la página no se puede elegir: cada grupo tendría una sola opción de ella.
 *
 * `apagado` lo usa el tablero publicado, que trae las cifras comparadas solo sin filtro (el producto de filtros por
 * preguntas crecería demasiado): con un filtro puesto el control queda apagado y dice por qué.
 *
 * Sin store.
 */

import { useId } from "react";
import type { FiltroActivo } from "../modelo/contratoVista";
import type { PreguntaDeComparar } from "./compararEnLaPagina";
import { OpcionesPlegables, type OpcionPlegable } from "./OpcionesPlegables";

export type CompararPorProps = {
  preguntas: readonly PreguntaDeComparar[];
  elegida: string | null;
  filtro: FiltroActivo;
  alElegir: (variable: string | null) => void;
  /** La causa por la que no se puede comparar ahora; con ella el control se ve apagado. */
  apagado?: string | null;
};

export const CAUSA_FILTRADA = "Comparación no disponible: la pregunta ya filtra la página";
/** Lo que dice el control apagado del tablero publicado con un filtro puesto. */
export const CAUSA_CON_FILTRO_PUBLICADO = "Comparación no disponible con filtros activos.";
export const ROTULO_CON_FILTRO_PUBLICADO = "Solo sin filtros";

export function CompararPor({ preguntas, elegida, filtro, alElegir, apagado = null }: CompararPorProps) {
  const id = useId();
  if (!preguntas.length) return null;
  // Apagado (tablero publicado con un filtro puesto): una sola opción que no se elige, con su causa.
  const opciones: OpcionPlegable[] = apagado
    ? [{ valor: "", etiqueta: ROTULO_CON_FILTRO_PUBLICADO, apagada: true, causa: apagado }]
    : [
        { valor: "", etiqueta: "Sin comparar" },
        ...preguntas.map((p) => {
          const filtrada = filtro.some((f) => f.variable === p.variable) && p.variable !== elegida;
          return { valor: p.variable, etiqueta: p.rotulo, apagada: filtrada, causa: filtrada ? CAUSA_FILTRADA : null };
        }),
      ];
  return (
    <div className={`tb-filtro tb-comparar-por${elegida && !apagado ? " is-activo" : ""}${apagado ? " is-apagado" : ""}`} title={apagado ?? undefined}>
      <span className="tb-filtro-rot" id={`${id}-rot`}>
        Comparar por
      </span>
      <OpcionesPlegables idRotulo={`${id}-rot`} opciones={opciones} elegida={apagado ? "" : (elegida ?? "")} alElegir={(v) => alElegir(v || null)} describe={apagado ? `${id}-causa` : undefined} />
      {apagado ? (
        <span id={`${id}-causa`} className="tb-solo-lector">
          {apagado}
        </span>
      ) : null}
    </div>
  );
}
