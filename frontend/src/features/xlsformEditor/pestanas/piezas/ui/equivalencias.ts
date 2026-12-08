// "Una por opción" en las equivalencias (H27, 2026-12-08): una fila por cada opción de la lista de la pregunta que
// todavía no tenga la suya, con el código como valor inicial (una escala de 1 a 5 vale de 1 a 5 hasta que se cambie).
// Un código que no es un número toma su lugar en la lista. Las filas ya armadas se conservan; las vacías se reemplazan.
import type { Equivalencia } from "../tipos";
import type { Opcion } from "./opciones";

export function unaPorOpcion(opciones: readonly Opcion[], actuales: readonly Equivalencia[]): Equivalencia[] {
  const armadas = actuales.filter((e) => e.ops.length > 0);
  const cubiertas = new Set(armadas.flatMap((e) => e.ops));
  const nuevas = opciones.flatMap((o, i): Equivalencia[] => {
    if (cubiertas.has(o.valor)) return [];
    const codigo = Number(o.valor);
    return [{ ops: [o.valor], v: o.valor.trim() !== "" && Number.isFinite(codigo) ? codigo : i + 1 }];
  });
  return [...armadas, ...nuevas];
}

/** ¿Falta alguna opción por tener su fila? Sin opciones (no hay pregunta elegida), no. */
export const faltanOpciones = (opciones: readonly Opcion[], actuales: readonly Equivalencia[]): boolean => {
  const cubiertas = new Set(actuales.flatMap((e) => e.ops));
  return opciones.some((o) => !cubiertas.has(o.valor));
};
