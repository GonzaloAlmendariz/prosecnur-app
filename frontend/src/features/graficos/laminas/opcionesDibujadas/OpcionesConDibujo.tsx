// Un ajuste que se elige por su dibujo: cada opción muestra cómo sale el gráfico y su rótulo debajo. Es un grupo de
// opciones del kit (flechas del teclado, una sola parada de tabulación).

import type { ReactNode } from "react";
import { GlidingRadioGroup } from "../../../../components/GlidingRadioGroup";
import { rotuloConAyuda } from "../tarjetaGrafico/rotuloConAyuda";
import { dibujoDeOpcion, rotuloDeOpcion } from "./dibujos";
import "./opcionesDibujadas.css";

export type OpcionDibujada = { value: string; label: string; hint?: string | null };

/** ¿Todas las opciones tienen dibujo? Con una sola sin él, el ajuste conserva su control. */
export const seDibujan = (graficador: string, arg: string, opciones: readonly OpcionDibujada[]): boolean =>
  opciones.length > 1 && opciones.every((o) => dibujoDeOpcion(graficador, arg, o.value) !== null);

type Props = {
  id: string;
  rotulo: string;
  marcas?: ReactNode;
  graficador: string;
  arg: string;
  opciones: readonly OpcionDibujada[];
  valor: string;
  onCambio: (v: string) => void;
};

export function OpcionesConDibujo({ id, rotulo, marcas, ...resto }: Props) {
  return (
    <div className="pulso-f6-dato is-apilado" data-qa={`opciones-${resto.arg}`}>
      <span className="pulso-f6-dato-rotulo" id={id}>{rotuloConAyuda(rotulo, marcas)}</span>
      <RejillaDeDibujos etiqueta={rotulo} {...resto} />
    </div>
  );
}

/** Dos opciones van a lo ancho, con el rótulo junto al dibujo; cuatro y siete u ocho, de a cuatro; el resto, de a tres. */
export const columnasDe = (n: number): 2 | 3 | 4 => (n === 2 ? 2 : n === 4 || n > 6 ? 4 : 3);

/** Solo la rejilla, para un control que ya tiene su rótulo. */
export function RejillaDeDibujos({ etiqueta, graficador, arg, opciones, valor, onCambio }: Omit<Props, "id" | "rotulo" | "marcas"> & { etiqueta: string }) {
  return (
    <GlidingRadioGroup value={valor} options={opciones} getOptionValue={(o) => o.value} onValueChange={onCambio} aria-label={etiqueta}
      className="pulso-od" data-columnas={columnasDe(opciones.length)}
      getOptionProps={(o) => ({ title: o.hint ? `${o.label}. ${o.hint}` : o.label })}>
      {(o) => (
        <>
          {dibujoDeOpcion(graficador, arg, o.value)}
          <span className="pulso-od-rotulo">{rotuloDeOpcion(graficador, arg, o.value, o.label)}</span>
        </>
      )}
    </GlidingRadioGroup>
  );
}
