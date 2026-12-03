// Ficha de "Ordenar opciones" con tabla de lugares: cuántas se marcan, la opción que pide texto, la que se marca sola
// y los textos que ve el encuestado. Cada control escribe su columna `pulso_orden*`; las opciones se editan en
// Respuesta. Sin interruptor de trato y sin textos por defecto: el analista los escribe y el ejemplo gris no se guarda
// (decisión de Gonzalo, 2026-12-03).

import { useId } from "react";
import { PulsoSelect, type PulsoSelectOption } from "../../../components/PulsoSelect";
import { textoPreguntaPlano } from "../helpers/markdownPregunta";
import { BloqueFicha, CampoTexto } from "../canvas/ficha/piezasFicha";
import type { ChoiceItem } from "../types";
import {
  EJEMPLOS_ORDEN,
  MAXIMO_LUGARES,
  lugares,
  ordenables,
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
  // "Sin tope" y "Ninguna" no se escriben: la columna queda vacía.
  const elegir = (campo: CampoOrden, vacio: string) => (v: string) => onCampo(campo, v === vacio ? "" : v);

  return (
    <BloqueFicha titulo="Tabla de lugares">
      <div className="xfot-campos" data-qa-geometry-group="xlsform/orden-tabla-campos" data-qa-geometry-contract="intrinsic">
        <CampoSelect etiqueta="Máximo a marcar" value={config.maximo ? String(config.maximo) : SIN_TOPE} options={maximos} onCambio={elegir("maximo", SIN_TOPE)} />
        <CampoSelect etiqueta="Opción que se marca sola" value={config.sola || NINGUNA} options={opcionesDeLista(choices, config.otro)} onCambio={elegir("sola", NINGUNA)} />
        <CampoSelect etiqueta="Opción con texto" value={config.otro || NINGUNA} options={opcionesDeLista(choices, config.sola)} onCambio={elegir("otro", NINGUNA)} />
        {config.otro ? (
          <CampoTexto etiqueta="Pregunta del texto" valor={config.otroTexto} onCambio={(v) => onCampo("otroTexto", v)} placeholder={EJEMPLOS_ORDEN.otroTexto} />
        ) : <span aria-hidden="true" />}
        <div className="xfot-ancho">
          <CampoTexto etiqueta="Instrucción para ordenar" valor={config.texto} onCambio={(v) => onCampo("texto", v)} multilinea placeholder={EJEMPLOS_ORDEN.texto} />
        </div>
        {config.maximo && config.maximo < ord.length ? (
          <div className="xfot-ancho">
            <CampoTexto etiqueta="Mensaje si marca más de la cuenta" valor={config.msgMax} onCambio={(v) => onCampo("msgMax", v)} placeholder={EJEMPLOS_ORDEN.msgMax} />
          </div>
        ) : null}
        {config.sola ? (
          <div className="xfot-ancho">
            <CampoTexto etiqueta="Mensaje si marca otra junto a la que va sola" valor={config.msgSola} onCambio={(v) => onCampo("msgSola", v)} placeholder={EJEMPLOS_ORDEN.msgSola} />
          </div>
        ) : null}
        <div className="xfot-ancho">
          <CampoTexto etiqueta="Mensaje si repite un lugar" valor={config.msgRepetido} onCambio={(v) => onCampo("msgRepetido", v)} placeholder={EJEMPLOS_ORDEN.msgRepetido} />
        </div>
        <div className="xfot-ancho">
          <CampoTexto etiqueta="Nota al pie de la tabla" valor={config.pie} onCambio={(v) => onCampo("pie", v)} placeholder={EJEMPLOS_ORDEN.pie} />
        </div>
        <div className="xfot-ancho">
          <CampoTexto etiqueta="Ayuda en el cuestionario impreso" valor={config.ayudaPapel} onCambio={(v) => onCampo("ayudaPapel", v)} placeholder={EJEMPLOS_ORDEN.ayudaPapel} />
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
