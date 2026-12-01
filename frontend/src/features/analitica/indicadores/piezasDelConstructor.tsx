// Piezas que comparten las partes del constructor (prototipo, `selPreg`,
// `selFuente`, `condFila`): el selector de pregunta o indicador, la fila de
// una condición y la lista de condiciones. Ninguna calcula: editan el borrador.

import type { ReactNode } from "react";

import type { Indicador } from "../../../api/indicadores";
import { ChipSeleccion } from "../../../components/ChipSeleccion";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoSelect, type PulsoSelectOption } from "../../../components/PulsoSelect";
import type { Borrador, CondicionDelBorrador } from "./borrador";
import type { EtiquetasDeBase } from "./modeloDeIndicadores";
import { esCodigoEspecial, type FuenteNumerica, type PreguntaDeLaBase } from "./preguntasDeLaBase";

/** Lo que recibe cada parte del constructor. */
export type PropsDeParte = {
  borrador: Borrador;
  editar: (cambio: (b: Borrador) => Borrador) => void;
  /** Preguntas de la base, sin las columnas de los indicadores. */
  preguntas: readonly PreguntaDeLaBase[];
  /** Preguntas numéricas e indicadores con número por caso que este indicador puede usar. */
  fuentes: readonly FuenteNumerica[];
  inds: readonly Indicador[];
  etiquetas: EtiquetasDeBase;
};

/** Un rótulo de campo con su control debajo, sin asociar por id: para grupos de controles. */
export function Campo({ rotulo, children, className }: { rotulo: string; children: ReactNode; className?: string }) {
  return (
    <div className={["ind-campo", className].filter(Boolean).join(" ")} role="group" aria-label={rotulo}>
      <span className="ind-campo-rotulo" aria-hidden="true">{rotulo}</span>
      {children}
    </div>
  );
}

function opcionDeFuente(f: FuenteNumerica): PulsoSelectOption {
  return {
    value: f.columna,
    textValue: f.etiqueta,
    label: f.indicador ? <>{f.etiqueta} <small className="ind-tenue-en-linea">indicador</small></> : f.etiqueta,
  };
}

/** Selector de una pregunta numérica o de un indicador con número por caso. */
export function SelectorDeFuente({ valor, fuentes, onCambio, ariaLabel }: {
  valor: string;
  fuentes: readonly FuenteNumerica[];
  onCambio: (columna: string) => void;
  ariaLabel: string;
}) {
  const opciones = fuentes.map(opcionDeFuente);
  // Una fuente guardada que ya no se ofrece (una columna que salió de la base) se sigue viendo.
  if (valor && !fuentes.some((f) => f.columna === valor)) opciones.unshift({ value: valor, label: valor });
  return (
    <PulsoSelect
      size="sm"
      ariaLabel={ariaLabel}
      value={valor || undefined}
      placeholder="Sin elegir"
      onValueChange={onCambio}
      options={opciones}
    />
  );
}

/** Selector de una pregunta de la base, filtrada por clase. */
export function SelectorDePregunta({ valor, preguntas, onCambio, ariaLabel, extra = [] }: {
  valor: string;
  preguntas: readonly PreguntaDeLaBase[];
  onCambio: (variable: string) => void;
  ariaLabel: string;
  /** Opciones que van después de las preguntas (los indicadores de una condición). */
  extra?: readonly FuenteNumerica[];
}) {
  const opciones: PulsoSelectOption[] = [
    ...preguntas.map((p) => ({ value: p.variable, label: p.etiqueta, textValue: p.etiqueta })),
    ...extra.map(opcionDeFuente),
  ];
  if (valor && !opciones.some((o) => o.value === valor)) opciones.unshift({ value: valor, label: valor });
  return (
    <PulsoSelect
      size="sm"
      ariaLabel={ariaLabel}
      value={valor || undefined}
      placeholder="Sin elegir"
      onValueChange={onCambio}
      options={opciones}
    />
  );
}

/** Los chips de las opciones de una pregunta; las especiales van con borde discontinuo. */
export function ChipsDeOpciones({ pregunta, elegidos, onAlternar, rotulo }: {
  pregunta: PreguntaDeLaBase;
  elegidos: readonly string[];
  onAlternar: (codigo: string, siguiente: boolean) => void;
  /** Nombre del grupo para el lector de pantalla. */
  rotulo: string;
}) {
  return (
    // C1: los chips miden su rótulo; no se igualan.
    <div className="ind-chips" role="group" aria-label={rotulo} data-qa-geometry-group={`analitica/indicadores-chips-${pregunta.variable}-${rotulo}`} data-qa-geometry-contract="intrinsic">
      {pregunta.opciones.map((o) => (
        <ChipSeleccion
          key={o.codigo}
          etiqueta={o.etiqueta}
          activo={elegidos.includes(o.codigo)}
          residual={esCodigoEspecial(o.codigo)}
          envuelve
          onAlternar={(siguiente) => onAlternar(o.codigo, siguiente)}
        />
      ))}
    </div>
  );
}

function FilaDeCondicion({ condicion, indice, preguntas, fuentes, onCambio, onQuitar }: {
  condicion: CondicionDelBorrador;
  indice: number;
  preguntas: readonly PreguntaDeLaBase[];
  fuentes: readonly FuenteNumerica[];
  onCambio: (c: CondicionDelBorrador) => void;
  onQuitar: (() => void) | null;
}) {
  const p = preguntas.find((x) => x.variable === condicion.variable) ?? null;
  const conOpciones = p !== null && p.clase !== "numero";
  const indicadores = fuentes.filter((f) => f.indicador !== null);
  return (
    <div className="ind-condicion" data-qa-geometry-member>
      <SelectorDePregunta
        ariaLabel={`Pregunta de la condición ${indice + 1}`}
        valor={condicion.variable}
        preguntas={preguntas}
        extra={indicadores}
        onCambio={(variable) => onCambio({ variable, codigos: [], min: "", max: "" })}
      />
      {!condicion.variable ? (
        <span className="ind-tenue">Sin pregunta</span>
      ) : conOpciones && p ? (
        <ChipsDeOpciones
          pregunta={p}
          rotulo={`Respuestas que cumplen la condición ${indice + 1}`}
          elegidos={condicion.codigos}
          onAlternar={(codigo, si) => onCambio({
            ...condicion,
            codigos: si ? [...condicion.codigos, codigo] : condicion.codigos.filter((c) => c !== codigo),
          })}
        />
      ) : (
        <span className="ind-rango">
          desde
          <PulsoInput size="sm" inputMode="decimal" aria-label={`Desde, condición ${indice + 1}`} value={condicion.min} onChange={(e) => onCambio({ ...condicion, min: e.target.value })} />
          hasta
          <PulsoInput size="sm" inputMode="decimal" aria-label={`Hasta, condición ${indice + 1}`} value={condicion.max} onChange={(e) => onCambio({ ...condicion, max: e.target.value })} />
        </span>
      )}
      {onQuitar ? (
        <PulsoButton variant="secondary" size="sm" onClick={onQuitar} aria-label={`Quitar la condición ${indice + 1}`}>Quitar</PulsoButton>
      ) : <span />}
    </div>
  );
}

/** La lista de condiciones de un porcentaje o de un conteo, con "Agregar condición". */
export function EditorDeCondiciones({ borrador, editar, preguntas, fuentes, minimo }: Pick<PropsDeParte, "borrador" | "editar" | "preguntas" | "fuentes"> & {
  /** Cuántas condiciones deben quedar como mínimo (una en un porcentaje). */
  minimo: number;
}) {
  const conds = borrador.condiciones;
  const cambiar = (k: number, c: CondicionDelBorrador) =>
    editar((b) => ({ ...b, condiciones: b.condiciones.map((x, i) => (i === k ? c : x)) }));
  return (
    <div className="ind-condiciones" data-qa-geometry-group="analitica/indicadores-condiciones" data-qa-geometry-contract="intrinsic">
      {conds.map((c, k) => (
        <FilaDeCondicion
          key={k}
          condicion={c}
          indice={k}
          preguntas={preguntas}
          fuentes={fuentes}
          onCambio={(x) => cambiar(k, x)}
          onQuitar={conds.length > minimo ? () => editar((b) => ({ ...b, condiciones: b.condiciones.filter((_, i) => i !== k) })) : null}
        />
      ))}
      <div className="ind-fila-acciones">
        <PulsoButton
          variant="secondary"
          size="sm"
          onClick={() => editar((b) => ({ ...b, condiciones: [...b.condiciones, { variable: "", codigos: [], min: "", max: "" }] }))}
        >
          Agregar condición
        </PulsoButton>
      </div>
    </div>
  );
}
