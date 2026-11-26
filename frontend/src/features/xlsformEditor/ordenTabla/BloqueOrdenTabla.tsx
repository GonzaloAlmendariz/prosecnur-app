// Ficha de "Ordenar opciones" con tabla de lugares: cuántas se marcan, la opción que pide texto, la que se marca sola,
// la instrucción y el trato. Cada control escribe su columna `pulso_orden*`; las opciones se editan en Respuesta.

import { useId } from "react";
import { PulsoSelect, type PulsoSelectOption } from "../../../components/PulsoSelect";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { textoPreguntaPlano } from "../helpers/markdownPregunta";
import { BloqueFicha, CampoTexto } from "../canvas/ficha/piezasFicha";
import type { ChoiceItem } from "../types";
import {
  MAXIMO_LUGARES,
  lugares,
  ordenables,
  otroTextoPorDefecto,
  textoPorDefecto,
  type CampoOrden,
  type ConfigOrdenTabla,
} from "./modeloOrdenTabla";
import "./ordenTabla.css";

const NINGUNA = "__ninguna";
const SIN_TOPE = "__sin_tope";
const SIN_REFERENCIAS = { etiquetaDe: () => undefined };

export const rotuloOpcion = (o: ChoiceItem) => textoPreguntaPlano(o.label, SIN_REFERENCIAS) || o.name;

function opcionesDeLista(choices: readonly ChoiceItem[], excluir = ""): PulsoSelectOption[] {
  const vistos = new Set<string>();
  const out: PulsoSelectOption[] = [{ value: NINGUNA, label: "Ninguna" }];
  for (const o of choices) {
    const c = o.name.trim();
    if (!c || c === excluir || vistos.has(c)) continue;
    vistos.add(c);
    out.push({ value: c, label: `${c}. ${rotuloOpcion(o)}`, textValue: rotuloOpcion(o) });
  }
  return out;
}

function CampoSelect({ etiqueta, value, options, onCambio }: { etiqueta: string; value: string; options: PulsoSelectOption[]; onCambio: (v: string) => void }) {
  const id = useId();
  return (
    <div className="xfh-campo">
      <label htmlFor={id}>{etiqueta}</label>
      <PulsoSelect id={id} value={value} options={options} onValueChange={onCambio} />
    </div>
  );
}

export function BloqueOrdenTabla({ config, choices, onCampo }: {
  config: ConfigOrdenTabla;
  choices: readonly ChoiceItem[];
  onCampo: (campo: CampoOrden, valor: string) => void;
}) {
  const ord = ordenables(config, choices.map((c) => c.name));
  const tope = Math.max(1, Math.min(MAXIMO_LUGARES, ord.length || MAXIMO_LUGARES));
  const maximos: PulsoSelectOption[] = [
    { value: SIN_TOPE, label: "Sin tope" },
    ...Array.from({ length: Math.max(tope, config.maximo ?? 0) }, (_, i) => ({ value: String(i + 1), label: String(i + 1) })),
  ];
  const n = lugares(config, ord.length);
  const usted = config.trato === "usted";
  // Las columnas vacías valen el defecto del contrato: "tu" y sin tope no se escriben.
  const elegir = (campo: CampoOrden, vacio: string) => (v: string) => onCampo(campo, v === vacio ? "" : v);

  return (
    <BloqueFicha titulo="Tabla de lugares">
      <div className="xfot-campos" data-qa-geometry-group="xlsform/orden-tabla-campos" data-qa-geometry-contract="intrinsic">
        <CampoSelect etiqueta="Máximo a marcar" value={config.maximo ? String(config.maximo) : SIN_TOPE} options={maximos} onCambio={elegir("maximo", SIN_TOPE)} />
        <CampoSelect etiqueta="Opción que se marca sola" value={config.sola || NINGUNA} options={opcionesDeLista(choices, config.otro)} onCambio={elegir("sola", NINGUNA)} />
        <CampoSelect etiqueta="Opción con texto" value={config.otro || NINGUNA} options={opcionesDeLista(choices, config.sola)} onCambio={elegir("otro", NINGUNA)} />
        {config.otro ? (
          <CampoTexto etiqueta="Pregunta del texto" valor={config.otroTexto} onCambio={(v) => onCampo("otroTexto", v)} placeholder={otroTextoPorDefecto(config.trato)} />
        ) : <span aria-hidden="true" />}
        <div className="xfot-ancho">
          <CampoTexto etiqueta="Instrucción para ordenar" valor={config.texto} onCambio={(v) => onCampo("texto", v)} multilinea placeholder={textoPorDefecto(config.trato)} />
        </div>
        <div className="xfot-ancho">
          <PulsoSwitch size="sm" label="Tratar de usted" checked={usted} onCheckedChange={(v) => onCampo("trato", v ? "usted" : "")} />
        </div>
      </div>
      {n > MAXIMO_LUGARES ? (
        <p className="xfh-aviso is-warn xfot-aviso" role="status">
          Hay {ord.length} opciones para ordenar y la tabla admite hasta {MAXIMO_LUGARES} lugares. Elige un máximo a marcar.
        </p>
      ) : null}
    </BloqueFicha>
  );
}
