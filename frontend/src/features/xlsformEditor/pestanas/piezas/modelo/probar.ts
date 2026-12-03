// =============================================================================
// piezas/modelo/probar.ts — probar una regla con el evaluador de la app
// =============================================================================
// No reimplementa el `val` del prototipo: escribe con `aXlsform`, parsea con `parseExpressionStrict` y evalúa con
// `evaluateExpr`. Lo que el evaluador de la app no soporta (repeticiones, `random`, `date`, `pulldata`, …) devuelve
// undefined, igual que una regla con huecos.
// =============================================================================

import { evaluateExpr, UnsupportedExpressionError, type SimAnswers } from "../../../logic/evaluate";
import { parseExpressionStrict } from "../../../logic/parse";
import type { ContextoArmador, Nodo } from "../tipos";
import { aXlsform } from "./escritura";

/** Evalúa una expresión ya escrita. `"."` es la respuesta actual. */
export function probarExpresion(texto: string, respuestas: Record<string, string | string[]>): string | number | boolean | undefined {
  if (!texto.trim()) return undefined;
  try {
    const r = evaluateExpr(parseExpressionStrict(texto), respuestas as SimAnswers);
    return typeof r === "number" && !Number.isFinite(r) ? undefined : r;
  } catch (e) {
    // Función que el evaluador no soporta, o expresión que el lector no acepta (el lector no exporta su error).
    if (e instanceof UnsupportedExpressionError || e instanceof Error) return undefined;
    throw e;
  }
}

export function probar(n: Nodo | null, ctx: ContextoArmador, respuestas: Record<string, string | string[]>): string | number | boolean | undefined {
  const e = aXlsform(n, ctx);
  if (!e.completa) return undefined;
  return probarExpresion(e.texto, respuestas);
}
