// Restricción condicionada: la regla se exige solo cuando se cumple otra condición. Es la forma que el armador por
// piezas escribe y relee como "Se exige solo cuando" (`if(cuando, regla, true())`, ver `piezas/modelo/lector.ts`).
// Se decide sobre el árbol de la expresión, sin el contexto del armador, para que la lista lo calcule por fila sin
// costo; una regla que el armador no lee como piezas pero tiene esa forma también es condicionada.
import { parseExpressionStrict } from "../logic/parse";
import type { Expr } from "../logic/ast";
import { rectificarComillas, tieneComillasTipograficas } from "../parsing/comillas";

function parsear(texto: string): Expr | null {
  try {
    return parseExpressionStrict(tieneComillasTipograficas(texto) ? rectificarComillas(texto) : texto);
  } catch {
    return null;
  }
}

/** true si la restricción es `if(condición, regla, true())` (o `true` sin paréntesis). */
export function esRestriccionCondicionada(texto: string | null | undefined): boolean {
  const limpio = (texto ?? "").trim();
  if (!limpio) return false;
  const e = parsear(limpio);
  if (!e || e.kind !== "call" || e.name !== "if" || e.args.length !== 3) return false;
  const otro = e.args[2]!;
  return otro.kind === "literal" && otro.value === true;
}
