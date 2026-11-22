/**
 * Segmentado del editor del tablero: pocas opciones cortas que se excluyen
 * (decimales, entrada de la animación, forma de las barras). Es el
 * `GlidingRadioGroup` del kit con el acabado de la casa (`controles.css`,
 * `.tablero-seg`): pista suave, opción elegida en una ficha blanca y texto en
 * el acento del módulo. Ocupa el ancho del campo.
 *
 * Para más de tres opciones o rótulos largos va un desplegable, no esto.
 */

import { GlidingRadioGroup, type GlidingRadioValue } from "../../../../../components/GlidingRadioGroup";
import "./controles.css";

export type OpcionDeSegmentado<V extends GlidingRadioValue> = readonly [valor: V, rotulo: string];

export type SegmentadoProps<V extends GlidingRadioValue> = {
  valor: V;
  opciones: readonly OpcionDeSegmentado<V>[];
  alCambiar: (valor: V) => void;
  /** Nombre accesible del grupo. */
  etiqueta: string;
  /** Opciones que no se pueden elegir. */
  apagada?: (valor: V) => boolean;
  /** `compacto`: del ancho de su contenido (filas de una lista), no del campo. */
  compacto?: boolean;
};

export function Segmentado<V extends GlidingRadioValue>({ valor, opciones, alCambiar, etiqueta, apagada, compacto = false }: SegmentadoProps<V>) {
  return (
    <GlidingRadioGroup
      value={valor}
      options={opciones}
      getOptionValue={(o) => o[0]}
      getOptionProps={apagada ? (o) => ({ disabled: apagada(o[0]) }) : undefined}
      onValueChange={alCambiar}
      className={`tablero-seg${compacto ? " is-compacto" : ""}`}
      aria-label={etiqueta}
    >
      {(o) => <span>{o[1]}</span>}
    </GlidingRadioGroup>
  );
}
