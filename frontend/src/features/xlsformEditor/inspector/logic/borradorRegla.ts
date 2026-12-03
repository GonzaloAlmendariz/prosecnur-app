// Una regla del armador a la que le falta el valor no se escribe en el formulario (capacitación, 2026-12-03). "Armar a
// mano" y "+ Agregar regla" escribían de inmediato `. = ''` y la pregunta quedaba con una restricción vigente que
// rechaza toda respuesta ("Tiene que quedar vacía" en un DNI). Ahora esa fila vive como borrador del armador hasta que
// tiene valor.

import type { Expr } from "../../logic/ast";
import { parseExpression } from "../../logic/parse";

function vacio(e: Expr): boolean {
  return e.kind === "literal" && typeof e.value === "string" && e.value.trim() === "";
}

function tieneComparacionSinValor(e: Expr): boolean {
  switch (e.kind) {
    case "compare":
      return (e.left.kind === "current" && vacio(e.right)) || (e.right.kind === "current" && vacio(e.left));
    case "logical":
      return e.operands.some(tieneComparacionSinValor);
    case "not":
      return tieneComparacionSinValor(e.operand);
    default:
      return false;
  }
}

/** La expresión que escribiría el armador compara la respuesta con un valor que nadie llenó. */
export function faltaValor(expresion: string): boolean {
  const ast = parseExpression(expresion);
  return !!ast && tieneComparacionSinValor(ast);
}
