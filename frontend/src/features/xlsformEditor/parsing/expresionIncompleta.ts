// =============================================================================
// parsing/expresionIncompleta.ts — paréntesis y comillas que no cierran
// =============================================================================
// F16 de la auditoría (2026-12-09): una validación ". >= 1 and (. <= 15" figuraba como nota informativa ("no se pudo
// interpretar"), aunque ODK Collect y Kobo no abren un formulario con una expresión así. Es la misma revisión que el
// servidor hace sobre los cálculos (`.xlsform_calculo_desbalance`), en las cuatro columnas de lógica y como error.
// =============================================================================

import type { BuilderDiagnostic, BuilderNode } from "../types";
import { COLUMNAS_EXPRESION } from "./comillas";

type Columna = (typeof COLUMNAS_EXPRESION)[number];

const TITULO: Record<Columna, string> = {
  relevant: "La condición está incompleta",
  constraint: "La validación está incompleta",
  calculation: "El cálculo está incompleto",
  choice_filter: "El filtro de opciones está incompleto",
};

/** null si cierra bien; si no, el motivo. Lo que va entre comillas no cuenta. */
export function motivoExpresionIncompleta(expr: string): string | null {
  let profundidad = 0;
  let comilla = "";
  for (const ch of expr) {
    if (comilla) {
      if (ch === comilla) comilla = "";
      continue;
    }
    if (ch === "'" || ch === '"') comilla = ch;
    else if (ch === "(") profundidad += 1;
    else if (ch === ")") {
      profundidad -= 1;
      if (profundidad < 0) return "cierra un paréntesis que no se abrió";
    }
  }
  if (comilla) return "deja unas comillas sin cerrar";
  if (profundidad > 0) return "deja un paréntesis sin cerrar";
  return null;
}

export function idExpresionIncompleta(columna: Columna, rowIndex: number): string {
  return `expresion-incompleta-${columna}-${rowIndex}`;
}

export function diagnosticosExpresionIncompleta(node: BuilderNode): BuilderDiagnostic[] {
  const out: BuilderDiagnostic[] = [];
  for (const columna of COLUMNAS_EXPRESION) {
    const valor = (columna === "choice_filter" ? node.choiceFilter : node[columna]) ?? "";
    if (!valor.trim()) continue;
    const motivo = motivoExpresionIncompleta(valor);
    if (!motivo) continue;
    out.push({
      id: idExpresionIncompleta(columna, node.rowIndex),
      level: "error",
      rowIndex: node.rowIndex,
      title: TITULO[columna],
      detail: `"${valor.trim()}" ${motivo}. El teléfono no abre el formulario así.`,
    });
  }
  return out;
}
