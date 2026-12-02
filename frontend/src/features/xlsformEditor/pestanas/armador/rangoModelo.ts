// "Entre" en un solo paso para una pregunta numérica (contraste del manual, 2026-12-02): desde y hasta, por ejemplo la
// edad de 18 a 99. Escribe `. >= a and . <= b` y conserva lo demás que la restricción ya exigía.

import { parseExpression, serializeExpression, type Expr } from "../../logic";
import { unirConY } from "./cuantasOpcionesModelo";

export type Rango = { desde: number | null; hasta: number | null };

const numeroDe = (e: Expr): number | null => (e.kind === "literal" && typeof e.value === "number" ? e.value : e.kind === "literal" && typeof e.value === "string" && /^-?\d+(\.\d+)?$/.test(e.value) ? Number(e.value) : null);

/** Cota sobre la propia respuesta: `. >= n` (desde) o `. <= n` (hasta), también al revés (`n <= .`). */
function cota(e: Expr): Partial<Rango> | null {
  if (e.kind !== "compare") return null;
  const izq = e.left.kind === "current" ? numeroDe(e.right) : null;
  const der = e.right.kind === "current" ? numeroDe(e.left) : null;
  if (izq !== null) return e.op === ">=" ? { desde: izq } : e.op === "<=" ? { hasta: izq } : null;
  if (der !== null) return e.op === "<=" ? { desde: der } : e.op === ">=" ? { hasta: der } : null;
  return null;
}

/** El rango que ya tiene la restricción y el resto de sus partes. */
export function leerRango(constraint: string): { rango: Rango; resto: string[] } {
  const raw = constraint.trim();
  const vacio: Rango = { desde: null, hasta: null };
  if (!raw) return { rango: vacio, resto: [] };
  const ast = parseExpression(raw);
  if (!ast || ast.kind === "raw") return { rango: vacio, resto: [raw] };
  const partes = ast.kind === "logical" && ast.op === "and" ? ast.operands : [ast];
  const rango: Rango = { ...vacio };
  const resto: string[] = [];
  for (const p of partes) {
    const c = cota(p);
    if (c?.desde !== undefined && rango.desde === null) rango.desde = c.desde;
    else if (c?.hasta !== undefined && rango.hasta === null) rango.hasta = c.hasta;
    else resto.push(serializeExpression(p));
  }
  return { rango, resto };
}

export function problemaRango(r: Rango): string | null {
  if (r.desde === null && r.hasta === null) return "Falta al menos uno de los dos límites.";
  if (r.desde !== null && r.hasta !== null && r.desde > r.hasta) return "El primer número tiene que ser menor o igual que el segundo.";
  return null;
}

/** La restricción con este rango, conservando lo demás. */
export function escribirRango(constraint: string, r: Rango): string {
  const partes = [...(r.desde !== null ? [`. >= ${r.desde}`] : []), ...(r.hasta !== null ? [`. <= ${r.hasta}`] : [])];
  return unirConY([...leerRango(constraint).resto, ...partes]);
}

/** Mensaje para quien escribe un valor fuera del rango. */
export function mensajeRango(r: Rango): string {
  if (r.desde !== null && r.hasta !== null) return `El valor debe estar entre ${r.desde} y ${r.hasta}.`;
  if (r.desde !== null) return `El valor debe ser ${r.desde} o más.`;
  return `El valor debe ser ${r.hasta} o menos.`;
}
