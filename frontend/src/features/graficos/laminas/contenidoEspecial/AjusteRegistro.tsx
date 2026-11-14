// Un ajuste de lámina con su control según el registro: lista de opciones, número acotado, interruptor o lista de
// preguntas. Lo comparten los bloques de ajustes de «Hallazgos clave» y «Resumen de diferencias»; los args con editor
// propio (capítulos, cruces con su nombre) los pinta cada bloque. La descripción del registro va en el «?» del rótulo
// (ADR 0135 §8), no en un párrafo debajo.

import { useId } from "react";
import type { ArgChoice, ArgMetadata } from "../../../../api/graficos";
import { PulsoSelect, type PulsoSelectOption } from "../../../../components/PulsoSelect";
import { Switch } from "../../../../components/Switch";
import { AyudaGlobo } from "../AyudaGlobo";
import { ListaPreguntas } from "../ListaPreguntas";
import { NumeroAcotado } from "../NumeroAcotado";
import "../datosGrafico.css";

type Props = {
  arg: ArgMetadata;
  /** Lo escrito en la lámina. */
  valor: unknown;
  /** Lo que rige: lo escrito o el valor por defecto del registro. */
  efectivo: unknown;
  onCambio: (v: unknown) => void;
};

/** Valor con el que va al select del kit la opción vacía: Radix reserva la cadena vacía para "sin selección". */
export const OPCION_VACIA = "__vacio";
export const aValorSelect = (v: string): string => (v === "" ? OPCION_VACIA : v);
export const deValorSelect = (v: string): string => (v === OPCION_VACIA ? "" : v);

/**
 * Las opciones de un arg del registro para el select del kit (G4, hallazgo 18). La descripción de la opción (`hint`) va
 * debajo de su nombre dentro del menú; en el disparador sólo se ve el nombre (datosGrafico.css, .pulso-f6-opcion).
 */
export function opcionesDelSelect(choices: readonly ArgChoice[]): PulsoSelectOption[] {
  return choices.map((o) => {
    const detalle = o.hint?.trim();
    return {
      value: aValorSelect(o.value),
      textValue: o.label,
      label: detalle
        ? (
          <span className="pulso-f6-opcion">
            <span className="pulso-f6-opcion-rotulo">{o.label}</span>
            <span className="pulso-f6-opcion-detalle">{detalle}</span>
          </span>
        )
        : o.label,
    };
  });
}

/** ¿AjusteRegistro sabe pintar este tipo? */
export const TIPOS_AJUSTE_REGISTRO: ReadonlySet<string> = new Set(["choice", "number", "bool", "variables_list"]);

export function AjusteRegistro({ arg: a, valor, efectivo, onCambio }: Props) {
  const id = useId();
  const idAyuda = `${id}-ayuda`;
  const describe = a.descripcion ? idAyuda : undefined;
  const ayuda = <AyudaGlobo id={idAyuda} rotulo={a.label} detalle={a.descripcion ?? ""} />;
  switch (a.tipo_input) {
    case "choice": {
      const opciones = a.choices ?? [];
      return (
        <div className="pulso-f6-dato is-apilado" data-campo={a.name}>
          <label className="pulso-f6-dato-rotulo" htmlFor={id}>{a.label}{ayuda}</label>
          <PulsoSelect id={id} size="sm" className="pulso-f6-dato-select" describedBy={describe}
            value={opciones.some((o) => o.value === String(efectivo ?? "")) ? aValorSelect(String(efectivo ?? "")) : ""}
            options={opcionesDelSelect(opciones)} onValueChange={(v) => onCambio(deValorSelect(v))} />
        </div>
      );
    }
    case "number":
      return (
        <div className="pulso-f6-dato" data-campo={a.name}>
          <label className="pulso-f6-dato-rotulo" htmlFor={id}>{a.label}{ayuda}</label>
          <NumeroAcotado id={id} rotulo={a.label} arg={a} valor={valor ?? a.default} describe={describe}
            placeholder={typeof a.default === "number" ? String(a.default) : ""} onCambio={onCambio} />
        </div>
      );
    case "bool":
      return (
        <div className="pulso-f6-dato" data-campo={a.name}>
          <span className="pulso-f6-dato-rotulo" id={`${id}-rotulo`}>{a.label}{ayuda}</span>
          <Switch checked={efectivo !== false} ariaLabel={a.label} onToggle={() => onCambio(efectivo === false)} />
        </div>
      );
    case "variables_list":
      return (
        <div className="pulso-f6-dato is-apilado" data-campo={a.name}>
          <span className="pulso-f6-dato-rotulo">{a.label}{ayuda}</span>
          <div className="pulso-f6-dato-control" role="group" aria-label={a.label}>
            <ListaPreguntas valor={valor} describe={describe} onCambio={(v) => onCambio(Array.isArray(v) && v.length ? v : null)} />
          </div>
        </div>
      );
    default:
      return null;
  }
}
