// El par de muestra del diseño de elección por pares (hallazgo 34, 2026-12-08): la vista previa salía a veces con dos
// perfiles idénticos, que no enseñan nada del experimento. Se prueba la semilla pedida y, si los dos perfiles salen
// iguales en todos los atributos, las siguientes hasta dar con un par distinto. Lógica pura.

import { calcularValores } from "../shell/simulador/calculosPrueba";
import type { BuilderNode } from "../types";
import { generarConjoint, validarDiseno, variableNivel, type DisenoConjoint } from "./modeloConjoint";

/** Cuántas semillas se prueban antes de aceptar un par igual (solo pasa si ningún atributo tiene dos niveles). */
const INTENTOS = 40;

export type ParDeMuestra = { valores: Record<string, string>; tabla: string; distintos: boolean };

export function parDeMuestra(d: DisenoConjoint, semilla: number): ParDeMuestra | null {
  if (validarDiseno(d).length) return null;
  const { survey } = generarConjoint({ ...d, tareas: 1 });
  const nodos = survey.map((f, i) => ({
    ...f,
    rowIndex: i,
    kind: f.type === "calculate" ? "calculate" : "note",
    relevant: "",
    typeInfo: { raw: f.type, base: f.type.split(" ")[0], listName: "" },
  })) as unknown as BuilderNode[];
  const tabla = survey.find((f) => f.name.endsWith("_tabla"))?.label ?? "";
  const iguales = (v: Record<string, string>) =>
    d.atributos.every((a) => (v[variableNivel(d, 1, "A", a.clave)] ?? "") === (v[variableNivel(d, 1, "B", a.clave)] ?? ""));
  let valores = calcularValores(nodos, {}, semilla);
  for (let k = 1; k < INTENTOS && iguales(valores); k += 1) valores = calcularValores(nodos, {}, semilla + k * 7919);
  return { valores, tabla, distintos: !iguales(valores) };
}
