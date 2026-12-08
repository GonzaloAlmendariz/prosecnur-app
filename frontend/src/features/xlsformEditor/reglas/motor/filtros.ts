// Voz de FILTRO DE OPCIONES (choice_filter): qué opciones de la lista se muestran. Los nombres sueltos son columnas
// de la hoja choices (el parser de lectura los entrega como `call "@campo"`).
//   Bureau = ${Bureau}                    → Muestra las opciones con Bureau igual a la respuesta de ‹Bureau›
//   selected(${gasto}, filter_Spent)      → Muestra las opciones con filter_Spent entre las marcadas en ‹Gasto›
//   selected(filter_Q, ${Q})              → Muestra las opciones con filter_Q que incluye la respuesta de ‹Q›
//   selected(${medios}, name)             → Muestra las opciones que se marcaron en ‹Medios›
//   edad_min <= ${edad}                   → Muestra las opciones con edad_min menor o igual que la respuesta de ‹Edad›
//   REF02CO = 'kk'                        → Muestra siempre las mismas opciones: las marcadas con kk en la columna REF02CO
//   ${pais} = 'PER' and (name = '1' or …) → Muestra solo las opciones ‹A›, ‹B› … cuando ‹País› es ‹Perú›
//   not(selected(${medios}, name))        → Muestra las opciones que no se marcaron en ‹Medios›
//   starts-with(name, ${dep})             → Muestra las opciones cuyo código empieza con la respuesta de ‹Dep›

import type { Expr } from "../../logic";
import { opcion, pregunta, type Contexto } from "./contexto";
import { capitalizar, enumerar, t, v, type Frase } from "./frase";
import { leerCondicion } from "./condicion";
import { literalLegible } from "./valores";

type Clausula =
  | { tipo: "coincide"; columnas: string[]; ref: string; negada: boolean }
  | { tipo: "marcada"; columna: string; ref: string }
  // La columna de la opción lista varios valores separados por espacio (forma compacta del filtro por opción).
  | { tipo: "incluye"; columna: string; ref: string }
  | { tipo: "igual"; columna: string; valor: string; negada: boolean }
  // Columna numérica de la opción contra una respuesta o un número: `edad_min <= ${edad}`.
  | { tipo: "compara"; columna: string; op: "<" | "<=" | ">" | ">="; ref: string | null; valor: string | null }
  | { tipo: "opciones"; valores: string[] }
  // `not(selected(${q}, name))`: lo que no se marcó antes (B8, 2026-12-06).
  | { tipo: "sinMarcar"; ref: string }
  // `starts-with(columna, ${q})`: la columna empieza con la respuesta (B8, 2026-12-06).
  | { tipo: "empieza"; columna: string; ref: string };

const campo = (e: Expr | undefined): string | null =>
  e?.kind === "call" && e.name === "@campo" && e.args[0]?.kind === "literal" ? String(e.args[0].value) : null;

function tieneCampo(e: Expr): boolean {
  if (campo(e) !== null) return true;
  if (e.kind === "compare") return tieneCampo(e.left) || tieneCampo(e.right);
  if (e.kind === "logical") return e.operands.some(tieneCampo);
  if (e.kind === "not") return tieneCampo(e.operand);
  if (e.kind === "call") return e.args.some(tieneCampo);
  return false;
}

function clausula(e: Expr): Clausula | null {
  if (e.kind === "not" && e.operand.kind === "call" && e.operand.name === "selected" && e.operand.args.length === 2) {
    const q = e.operand.args[0];
    if (q?.kind === "ref" && campo(e.operand.args[1]) === "name") return { tipo: "sinMarcar", ref: q.name };
  }
  if (e.kind === "call" && e.name === "starts-with" && e.args.length === 2) {
    const col = campo(e.args[0]);
    const q = e.args[1];
    if (col !== null && q?.kind === "ref") return { tipo: "empieza", columna: col, ref: q.name };
  }
  if (e.kind === "compare" && (e.op === "=" || e.op === "!=")) {
    const [col, otro] = campo(e.left) !== null ? [campo(e.left)!, e.right] : campo(e.right) !== null ? [campo(e.right)!, e.left] : [null, null];
    if (col === null || !otro) return null;
    if (otro.kind === "ref") return { tipo: "coincide", columnas: [col], ref: otro.name, negada: e.op === "!=" };
    if (otro.kind === "literal") {
      if (col === "name" && e.op === "=") return { tipo: "opciones", valores: [String(otro.value)] };
      return { tipo: "igual", columna: col, valor: String(otro.value), negada: e.op === "!=" };
    }
    return null;
  }
  if (e.kind === "compare" && (e.op === "<" || e.op === "<=" || e.op === ">" || e.op === ">=")) {
    const izquierda = campo(e.left) !== null;
    const col = izquierda ? campo(e.left) : campo(e.right);
    const otro = izquierda ? e.right : e.left;
    if (col === null) return null;
    // Con la columna a la derecha se lee al revés: `${edad} >= edad_min` es `edad_min <= ${edad}`.
    const op = izquierda ? e.op : ({ "<": ">", "<=": ">=", ">": "<", ">=": "<=" } as const)[e.op];
    if (otro.kind === "ref") return { tipo: "compara", columna: col, op, ref: otro.name, valor: null };
    if (otro.kind === "literal") return { tipo: "compara", columna: col, op, ref: null, valor: String(otro.value) };
    return null;
  }
  if (e.kind === "call" && e.name === "selected" && e.args.length === 2) {
    const col = campo(e.args[1]);
    const q = e.args[0];
    if (col !== null && q?.kind === "ref") return { tipo: "marcada", columna: col, ref: q.name };
    const colLista = campo(e.args[0]);
    const r = e.args[1];
    if (colLista !== null && r?.kind === "ref") return { tipo: "incluye", columna: colLista, ref: r.name };
  }
  return null;
}

/** Junta cláusulas que dicen lo mismo con distintos valores (opciones sueltas; columnas contra la misma pregunta). */
function agrupar(cs: Clausula[]): Clausula[] {
  const out: Clausula[] = [];
  for (const c of cs) {
    const prev = out[out.length - 1];
    if (prev?.tipo === "opciones" && c.tipo === "opciones") prev.valores.push(...c.valores);
    else if (prev?.tipo === "coincide" && c.tipo === "coincide" && prev.ref === c.ref && prev.negada === c.negada) prev.columnas.push(...c.columnas);
    else out.push(c.tipo === "opciones" ? { tipo: "opciones", valores: [...c.valores] } : c.tipo === "coincide" ? { ...c, columnas: [...c.columnas] } : c);
  }
  return out;
}

/** El sujeto de la frase: "cuyo código" o, para otra columna de la lista, "con <columna>" seguido del verbo sin
 *  "es" (hallazgo 19, 2026-12-08: "cuya columna departamento coincide con…" hablaba de la hoja, no de las opciones). */
function columna(nombre: string): Frase {
  return nombre === "name" ? [t("cuyo código")] : [t("con"), v(nombre)];
}

/** El verbo según el sujeto: "cuyo código coincide con" frente a "con departamento igual a". */
function verbo(nombre: string, deCodigo: string, deColumna: string): Frase {
  return [t(nombre === "name" ? deCodigo : deColumna)];
}

function frasear(c: Clausula, ctx: Contexto, lista: string, sola: boolean): Frase {
  switch (c.tipo) {
    case "coincide": {
      const cols = c.columnas.length === 1 ? columna(c.columnas[0]!) : [t("con"), ...enumerar(c.columnas.map((x) => [v(x)]), "o")];
      const primera = c.columnas.length === 1 ? c.columnas[0]! : "";
      return [
        ...cols,
        ...verbo(primera, c.negada ? "no coincide con" : "coincide con", c.negada ? "distinto de" : "igual a"),
        ...(sola ? [t("la respuesta de")] : []),
        pregunta(c.ref, ctx),
      ];
    }
    case "marcada":
      // `selected(${q}, name)`: las mismas opciones que se marcaron antes ("cuyo código está marcada" no concordaba).
      if (c.columna === "name") return [t("que se marcaron en"), pregunta(c.ref, ctx)];
      return [...columna(c.columna), t("entre las marcadas en"), pregunta(c.ref, ctx)];
    case "compara": {
      const comparacion = { "<": "menor que", "<=": "menor o igual que", ">": "mayor que", ">=": "mayor o igual que" }[c.op];
      const contra = c.ref !== null ? [...(sola ? [t("la respuesta de")] : []), pregunta(c.ref, ctx)] : [v(literalLegible(c.valor ?? ""))];
      return [...columna(c.columna), ...verbo(c.columna, `es ${comparacion}`, comparacion), ...contra];
    }
    case "sinMarcar":
      return [t("que no se marcaron en"), pregunta(c.ref, ctx)];
    case "empieza":
      return [...columna(c.columna), ...verbo(c.columna, "empieza con", "que empieza con"), ...(sola ? [t("la respuesta de")] : []), pregunta(c.ref, ctx)];
    case "incluye":
      return [...columna(c.columna), ...verbo(c.columna, "incluye", "que incluye"), ...(sola ? [t("la respuesta de")] : []), pregunta(c.ref, ctx)];
    case "igual":
      return [t("con"), v(c.columna), t(c.negada ? "distinto de" : "igual a"), v(literalLegible(c.valor))];
    case "opciones": {
      const piezas = c.valores.map((val) => [opcion(lista, val, ctx) ?? v(val)]);
      return [t(c.valores.length === 1 ? "la opción" : "las opciones"), ...enumerar(piezas, sola ? "y" : "o")];
    }
  }
}

/** Cláusulas de un nivel (or / and / una sola), o null si alguna no se reconoce. */
function clausulas(e: Expr, op: "and" | "or"): Clausula[] | null {
  const ops = e.kind === "logical" && e.op === op ? e.operands : [e];
  const cs = ops.map((o) => (o.kind === "logical" && o.op === "or" && op === "or" ? clausulas(o, "or") : [clausula(o)]));
  if (cs.some((x) => !x || x.some((c) => !c))) return null;
  return agrupar((cs as Clausula[][]).flat());
}

/** `fijo`: el filtro no mira ninguna respuesta, así que muestra siempre el mismo subconjunto de la lista. */
function leerOpciones(e: Expr, ctx: Contexto, lista: string, fijo: boolean): Frase | null {
  const cs = clausulas(e, e.kind === "logical" && e.op === "and" ? "and" : "or");
  if (!cs || !cs.length) return null;
  const y = e.kind === "logical" && e.op === "and";
  if (cs.length === 1) {
    const c = cs[0]!;
    if (c.tipo === "opciones") return [t(fijo ? "muestra siempre solo" : "muestra solo"), ...frasear(c, ctx, lista, true)];
    if (c.tipo === "igual" && fijo) {
      return [t(c.negada ? "muestra siempre las mismas opciones: las que no tienen" : "muestra siempre las mismas opciones: las marcadas con"), v(literalLegible(c.valor)), t("en la columna"), v(c.columna)];
    }
    if (c.tipo === "igual") return [t("muestra solo las opciones"), ...frasear(c, ctx, lista, true)];
    return [t("muestra las opciones"), ...frasear(c, ctx, lista, true)];
  }
  const partes = cs.map((c) => frasear(c, ctx, lista, false));
  return [t("muestra las opciones"), ...enumerar(partes, y ? "y" : "o")];
}

export function leerFiltro(e: Expr, ctx: Contexto, lista: string): Frase | null {
  // Partes con columna (qué opciones) y partes sin columna (cuándo): "… cuando ‹País› es ‹Perú›".
  const operandos = e.kind === "logical" && e.op === "and" ? e.operands : [e];
  const conCampo = operandos.filter(tieneCampo);
  const sinCampo = operandos.filter((o) => !tieneCampo(o));
  if (!conCampo.length) return null;
  const opciones = leerOpciones(conCampo.length === 1 ? conCampo[0]! : { kind: "logical", op: "and", operands: conCampo }, ctx, lista, !sinCampo.length);
  if (!opciones) return null;
  if (!sinCampo.length) return capitalizar(opciones);
  const cuando = leerCondicion(sinCampo.length === 1 ? sinCampo[0]! : { kind: "logical", op: "and", operands: sinCampo }, ctx);
  return cuando ? capitalizar([...opciones, t("cuando"), ...cuando]) : null;
}
