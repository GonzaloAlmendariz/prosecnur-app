// =============================================================================
// logic/serialize.ts — serializador de AST a string ODK canónico
// =============================================================================
// Recorre un `Expr` y emite la expresión ODK equivalente. La salida es
// estable (mismo AST → mismo string), legible (espacios alrededor de
// operadores, paréntesis solo cuando importan) y compatible con el
// estándar ODK Collect / KoBoCollect.
//
// Reglas de paréntesis:
//   - AND dentro de OR siempre lleva paréntesis: (a and b) or c.
//   - Comparaciones llevan paréntesis solo dentro de aritmética o de otra comparación.
//   - `not(...)` es función, ya tiene paréntesis propios.
//   - Operandos de comparación nunca son lógicos, así que no hace falta
//     parentizarlos (un AST bien formado nunca pone `and` dentro de `=`).
//   - Aritmética (`call` con nombre `+ - * div mod`): infija, con paréntesis
//     solo donde la precedencia o el orden lo exigen (izquierda a derecha).
//   - `@padre` es `..`; `@campo` es un nombre suelto; `@ruta` es
//     `/prefijo[filtro]/sufijo`.
// =============================================================================

import type { Expr } from "./ast";

export function serializeExpression(expr: Expr | null): string {
  if (!expr) return "";
  return emit(expr, 0);
}

/**
 * Emite el AST. `parentPrecedence` define la precedencia del contexto
 * para decidir si parentizar:
 *   0 = top-level / inside not/call/group (no parens needed)
 *   1 = OR (operands son AND o más altos)
 *   2 = AND (operands son comparaciones o más altos)
 *   3 = compare (no tiene operandos lógicos)
 *   4 = suma y resta
 *   5 = producto, división y resto
 *   6 = operando derecho de un producto (fuerza paréntesis en otro producto)
 */
function emit(expr: Expr, parentPrecedence: number): string {
  switch (expr.kind) {
    case "ref":
      return `\${${expr.name}}`;
    case "current":
      return ".";
    case "literal":
      return emitLiteral(expr.value);
    case "raw":
      return expr.text;
    case "compare": {
      const left = emit(expr.left, 3);
      const right = emit(expr.right, 3);
      // Dentro de aritmética o de otra comparación, (a = 1) + (b = 1) conserva sus paréntesis.
      return parentPrecedence >= 3 ? `(${left} ${expr.op} ${right})` : `${left} ${expr.op} ${right}`;
    }
    case "logical": {
      const myPrecedence = expr.op === "and" ? 2 : 1;
      const inner = expr.operands
        .map((op) => emit(op, myPrecedence))
        .join(` ${expr.op} `);
      // Necesitamos paréntesis si nos colocan dentro de un operador con
      // precedencia mayor o igual (ej. AND dentro de un compare, OR dentro
      // de AND/compare).
      return parentPrecedence > myPrecedence ? `(${inner})` : inner;
    }
    case "not":
      return `not(${emit(expr.operand, 0)})`;
    case "call": {
      const aritmetica = PRECEDENCIA_ARITMETICA[expr.name];
      if (aritmetica && expr.args.length === 2) {
        // Izquierda a derecha: el operando derecho con la misma precedencia lleva paréntesis (a - (b - c)).
        const texto = `${emit(expr.args[0]!, aritmetica)} ${expr.name} ${emit(expr.args[1]!, aritmetica + 1)}`;
        return parentPrecedence > aritmetica ? `(${texto})` : texto;
      }
      if (expr.name === "@padre" && expr.args.length === 0) return "..";
      if (expr.name === "@campo" && expr.args[0]?.kind === "literal") return String(expr.args[0].value);
      if (expr.name === "@ruta" && expr.args[0]?.kind === "literal") {
        const [prefijo, filtro, sufijo] = expr.args;
        const resto = sufijo?.kind === "literal" ? String(sufijo.value) : "";
        return `${String(prefijo!.kind === "literal" ? prefijo!.value : "")}${filtro ? `[${emit(filtro, 0)}]` : ""}${resto}`;
      }
      return `${expr.name}(${expr.args.map((a) => emit(a, 0)).join(", ")})`;
    }
  }
}

const PRECEDENCIA_ARITMETICA: Record<string, number> = { "+": 4, "-": 4, "*": 5, div: 5, mod: 5 };

function emitLiteral(value: string | number | boolean): string {
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") return String(value);
  // String literal con comillas simples (estándar ODK). Solo escapamos la
  // comilla simple — los backslashes se preservan literal porque en ODK
  // no son escapes (los necesita intactos para regex: `\d`, `\s`, etc.).
  // El parser respeta la misma convención.
  const escaped = value.replace(/'/g, "\\'");
  return `'${escaped}'`;
}
