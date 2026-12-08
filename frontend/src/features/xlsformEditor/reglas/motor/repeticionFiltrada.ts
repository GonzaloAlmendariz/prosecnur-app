// Lectura de las vueltas de una repetición que cumplen una condición (lo que escriben los bloques "en cuántas vueltas
// se cumple", "un dato de la vuelta que cumple", "la suma en las vueltas que cumplen" y "como máximo N vueltas
// cumplen que"):
//   count(/data/miembros[edad_m < 18])            → cuántas filas de ‹Miembros› cumplen que ‹Edad› es menor que 18
//   /data/miembros[parentesco = '1']/nombre_m     → ‹Nombre› de la fila de ‹Miembros› en la que ‹Parentesco› es ‹Jefe›
//   sum(/data/miembros[sexo = '2']/ingreso)       → la suma de ‹Ingreso› en las filas de ‹Miembros› en las que …
//   count(../../miembros[parentesco = '1']) <= 1  → como máximo 1 fila de ‹Miembros› cumple que ‹Parentesco› es ‹Jefe›

import type { CompareOp, Expr } from "../../logic";
import { piezaGrupo, pregunta, type Contexto } from "./contexto";
import { t, v, type Frase } from "./frase";
import { leerCondicion } from "./condicion";
import { filtroComoCondicion, rutaFiltrada, type RutaFiltrada } from "./rutas";
import { numeroDe } from "./valores";

/** La condición del filtro, leída sobre las preguntas de cada fila. */
function condicionDe(r: RutaFiltrada, ctx: Contexto): Frase | null {
  return leerCondicion(filtroComoCondicion(r.filtro), ctx);
}

const esConteo = (e: Expr): RutaFiltrada | null =>
  e.kind === "call" && e.name === "count" && e.args.length === 1 ? (((r) => (r && r.campo === null ? r : null))(rutaFiltrada(e.args[0]))) : null;

/** Valor de una ruta filtrada: el conteo, el dato de la fila que cumple, o la suma, el mayor o el menor de esas filas. */
export function leerValorFiltrado(e: Expr, ctx: Contexto): Frase | null {
  if (e.kind !== "call") return null;
  const conteo = esConteo(e);
  if (conteo) {
    const c = condicionDe(conteo, ctx);
    return c ? [t("cuántas filas de"), piezaGrupo(conteo.repeticion, ctx), t("cumplen que"), ...c] : null;
  }
  if (e.name === "@ruta") {
    const r = rutaFiltrada(e);
    if (!r?.campo) return null;
    const c = condicionDe(r, ctx);
    return c ? [pregunta(r.campo, ctx), t("de la fila de"), piezaGrupo(r.repeticion, ctx), t("en la que"), ...c] : null;
  }
  const cabecera: Record<string, string> = { sum: "la suma de", max: "el mayor valor de", min: "el menor valor de" };
  if (cabecera[e.name] && e.args.length === 1) {
    const r = rutaFiltrada(e.args[0]);
    if (!r?.campo) return null;
    const c = condicionDe(r, ctx);
    return c ? [t(cabecera[e.name]!), pregunta(r.campo, ctx), t("en las filas de"), piezaGrupo(r.repeticion, ctx), t("en las que"), ...c] : null;
  }
  return null;
}

/** `count(…[filtro]) <= N` y sus hermanas: cuántas filas cumplen, dicho con la cota delante. null si no tiene esa forma. */
export function leerConteoComparado(e: Extract<Expr, { kind: "compare" }>, ctx: Contexto): Frase | null {
  const r = esConteo(e.left);
  const n = numeroDe(e.right);
  if (!r || n === null || !Number.isInteger(n) || n < 0 || e.op === "!=") return null;
  const c = condicionDe(r, ctx);
  if (!c) return null;
  const rep = piezaGrupo(r.repeticion, ctx);
  const ninguna: Frase = [t("ninguna fila de"), rep, t("cumple que"), ...c];
  // "más de 1 fila de ‹X› cumplen": la cifra concuerda con la palabra fila y el verbo, con lo que la cota afirma.
  const cota = (palabra: string, k: number, plural = k !== 1): Frase =>
    [t(palabra), v(`${k} ${k === 1 ? "fila" : "filas"}`), t("de"), rep, t(plural ? "cumplen que" : "cumple que"), ...c];
  const porOp: Record<Exclude<CompareOp, "!=">, () => Frase> = {
    "<=": () => (n === 0 ? ninguna : cota("como máximo", n)),
    "<": () => (n <= 1 ? ninguna : cota("menos de", n)),
    "=": () => (n === 0 ? ninguna : cota("exactamente", n)),
    ">=": () => (n <= 1 ? [t("al menos una fila de"), rep, t("cumple que"), ...c] : cota("al menos", n)),
    ">": () => (n === 0 ? [t("al menos una fila de"), rep, t("cumple que"), ...c] : cota("más de", n, true)),
  };
  return porOp[e.op]();
}
