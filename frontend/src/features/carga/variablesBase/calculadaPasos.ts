// Los pasos del editor de una variable calculada en su panel lateral (C-02 de
// la segunda pasada): regla, preguntas y nombre. Decide qué paso está hecho,
// cuál es el actual y por qué "Guardar y calcular" sigue deshabilitado. La
// validación es la de `validarCalculada`; aquí solo se reparte por paso.

import type { OpcionBase } from "../../../api/baseVariables";
import { validarCalculada, type BorradorCalculada } from "./variablesBaseModel";

export type PasoCalculada = "regla" | "preguntas" | "nombre";

export type EstadoDePaso = "hecho" | "actual" | "pendiente";

export const PASOS_CALCULADA: readonly { id: PasoCalculada; rotulo: string }[] = [
  { id: "regla", rotulo: "Regla" },
  { id: "preguntas", rotulo: "Preguntas" },
  { id: "nombre", rotulo: "Nombre" },
];

/** El rótulo del paso de preguntas según la regla: una fórmula no elige preguntas. */
export function rotuloDePreguntas(regla: BorradorCalculada["regla"]): string {
  if (regla === "formula") return "Fórmula";
  if (regla === "recodificar") return "Pregunta y escala";
  return "Preguntas";
}

export type RevisionCalculada = {
  /** Lo que falta en la regla elegida (preguntas, códigos, escala o fórmula). */
  deRegla: string[];
  /** Lo que falta en el nombre y la etiqueta. */
  deNombre: string[];
  /** El primer faltante en el orden de los pasos: es el motivo de no poder guardar. */
  motivo: string | null;
  pasos: Record<PasoCalculada, EstadoDePaso>;
};

/**
 * Reparte los errores de `validarCalculada` entre la regla y el nombre. Los de
 * la regla salen de validar el mismo borrador sin nombre ni etiqueta: así
 * quedan fuera los dos faltantes de nombre, que esa función pone siempre
 * primero, y un error de la regla nunca depende de cómo se llama la variable.
 */
export function revisarCalculada(
  b: BorradorCalculada,
  ocupados: readonly string[],
  opcionesOrigen: readonly OpcionBase[] = [],
): RevisionCalculada {
  const todos = validarCalculada(b, ocupados, opcionesOrigen);
  const sinNombre = validarCalculada({ ...b, nombre: "", etiqueta: "" }, ocupados, opcionesOrigen);
  const deRegla = sinNombre.slice(2);
  const enRegla = new Set(deRegla);
  const deNombre = todos.filter((e) => !enRegla.has(e));
  const reglaLista = deRegla.length === 0;
  const nombreListo = deNombre.length === 0;
  return {
    deRegla,
    deNombre,
    motivo: deRegla[0] ?? deNombre[0] ?? null,
    pasos: {
      regla: "hecho",
      preguntas: reglaLista ? "hecho" : "actual",
      nombre: nombreListo ? "hecho" : reglaLista ? "actual" : "pendiente",
    },
  };
}
