// Condición de una conexión del Mapa de lógica: qué operadores ofrece según el tipo de la pregunta de origen, qué
// expresión escribe, y cómo se combina, reemplaza o quita una rama de un `relevant` que ya existía.
//
// Contraste del manual con el código (2026-12-01):
//   E1: desde una selección múltiple, "es igual a" escribía `${x} = 'v'`, que XLSForm no evalúa como "incluye";
//       ahora es `selected(${x}, 'v')`.
//   E2: "Editar condición" combinaba la nueva con la anterior; ahora reemplaza la rama de ese origen.
//   E3: "Eliminar" borraba la condición entera del destino; ahora quita solo las partes que citan al origen.
//   Mejora 1: en preguntas numéricas, mayor, menor, al menos, como máximo y entre.

import { collectRefs, parseExpression, serializeExpression, type Expr } from "../logic";

export type OperadorConexion =
  | "exists"
  | "missing"
  | "equals"
  | "not_equals"
  | "includes"
  | "not_includes"
  | "gt"
  | "lt"
  | "gte"
  | "lte"
  | "between";

export type ClaseOrigen = "varias" | "una" | "numero" | "otra";

export function claseDeOrigen(baseType: string | undefined): ClaseOrigen {
  const b = (baseType ?? "").toLowerCase();
  if (b.startsWith("select_multiple")) return "varias";
  if (b.startsWith("select_one") || b === "rank") return "una";
  if (b === "integer" || b === "decimal" || b === "range") return "numero";
  return "otra";
}

/** Operadores que se ofrecen para un origen, con su texto ("Cuando X …"). */
export function operadoresDe(clase: ClaseOrigen): readonly { op: OperadorConexion; texto: string }[] {
  const base = [
    { op: "exists" as const, texto: "tiene un valor" },
    { op: "missing" as const, texto: "está vacío" },
  ];
  if (clase === "varias") {
    return [...base, { op: "includes", texto: "incluye…" }, { op: "not_includes", texto: "no incluye…" }];
  }
  if (clase === "numero") {
    return [
      ...base,
      { op: "equals", texto: "es igual a…" },
      { op: "not_equals", texto: "es distinto de…" },
      { op: "gt", texto: "es mayor que…" },
      { op: "lt", texto: "es menor que…" },
      { op: "gte", texto: "es al menos…" },
      { op: "lte", texto: "es como máximo…" },
      { op: "between", texto: "está entre…" },
    ];
  }
  return [...base, { op: "equals", texto: "es igual a…" }, { op: "not_equals", texto: "es distinto de…" }];
}

/**
 * El operador marcado al abrir el panel (2026-12-09, recorrido del capítulo 01): desde una selección con lista, casi
 * siempre la rama va con una respuesta ("es Sí"), así que abre en "es igual a" (o "incluye" en múltiple) con las
 * opciones a la vista. Antes abría en "tiene un valor" y un clic en "Crear conexión" dejaba una rama que se cumple
 * con cualquier respuesta, también con "No".
 */
export function operadorInicial(clase: ClaseOrigen, conLista: boolean): OperadorConexion {
  if (conLista && clase === "una") return "equals";
  if (conLista && clase === "varias") return "includes";
  return "exists";
}

export const pideValor = (op: OperadorConexion) => op !== "exists" && op !== "missing";
export const pideSegundoValor = (op: OperadorConexion) => op === "between";

const comillas = (v: string) => `'${v.replace(/'/g, "\\'")}'`;
/** Un número va sin comillas; cualquier otro valor, entre comillas simples. */
const valorNumerico = (v: string) => (/^-?\d+(\.\d+)?$/.test(v.trim()) ? v.trim() : comillas(v));

/** Operadores que aceptan varias opciones de la lista a la vez: "marca esta o esta" y "no marca ninguna" en una
 *  selección múltiple; "es esta o esta" y "no es ninguna" en una selección única. */
export const aceptaVarias = (op: OperadorConexion, clase: ClaseOrigen = "varias") =>
  op === "includes" || op === "not_includes" || ((clase === "una" || clase === "varias") && (op === "equals" || op === "not_equals"));

/**
 * Expresión `relevant` de una condición. `valor2` solo para "entre". `valor` puede traer varias opciones (solo
 * "incluye…" y "no incluye…"): "marca a o b" es `(selected(x,'a') or selected(x,'b'))` y "no marca ninguna de a, b" es
 * `not(selected(x,'a')) and not(selected(x,'b'))` (pedido de Gonzalo, 2026-12-03). Con una sola, la de siempre.
 */
export function expresionDeCondicion(nombre: string, clase: ClaseOrigen, op: OperadorConexion, valor: string | readonly string[] = "", valor2 = ""): string {
  const x = `\${${nombre}}`;
  if (typeof valor !== "string") {
    const vs = valor.filter((v) => v.trim() !== "");
    if (vs.length > 1 && aceptaVarias(op, clase)) {
      const multiple = clase === "varias" || op === "includes" || op === "not_includes";
      const es = (v: string) => (multiple ? `selected(${x}, ${comillas(v)})` : `${x} = ${comillas(v)}`);
      const noEs = (v: string) => (multiple ? `not(selected(${x}, ${comillas(v)}))` : `${x} != ${comillas(v)}`);
      const positivo = op === "includes" || op === "equals";
      return positivo ? `(${vs.map(es).join(" or ")})` : vs.map(noEs).join(" and ");
    }
    return expresionDeCondicion(nombre, clase, op, vs[0] ?? "", valor2);
  }
  const v = clase === "numero" ? valorNumerico(valor) : comillas(valor);
  switch (op) {
    case "exists":
      return `${x} != ''`;
    case "missing":
      return `${x} = ''`;
    case "includes":
      return `selected(${x}, ${comillas(valor)})`;
    case "not_includes":
      return `not(selected(${x}, ${comillas(valor)}))`;
    case "equals":
      return clase === "varias" ? `selected(${x}, ${comillas(valor)})` : `${x} = ${v}`;
    case "not_equals":
      return clase === "varias" ? `not(selected(${x}, ${comillas(valor)}))` : `${x} != ${v}`;
    case "gt":
      return `${x} > ${v}`;
    case "lt":
      return `${x} < ${v}`;
    case "gte":
      return `${x} >= ${v}`;
    case "lte":
      return `${x} <= ${v}`;
    case "between":
      return `${x} >= ${v} and ${x} <= ${valorNumerico(valor2)}`;
  }
}

const normal = (s: string) => s.replace(/\s+/g, " ").trim();

/** Suma una condición nueva a la existente con Y u O; si ya estaba como rama, no la repite. */
export function combinarCondicion(existente: string, nueva: string, combinador: "and" | "or"): string {
  const ex = existente.trim();
  const nu = nueva.trim();
  if (!ex) return nu;
  const ast = parseExpression(ex);
  const ramas = ast && ast.kind === "logical" && ast.op === combinador ? ast.operands.map(serializeExpression) : [ex];
  if (ramas.some((r) => normal(r) === normal(nu)) || normal(ex) === normal(nu)) return ex;
  return `${ex} ${combinador} ${nu}`;
}

/** Ramas de primer nivel (las de un `and`/`or` raíz, o la expresión entera) y el operador que las une. */
function ramas(expr: string): { op: "and" | "or" | null; partes: Expr[] } | null {
  const ast = parseExpression(expr);
  if (!ast || ast.kind === "raw") return null;
  if (ast.kind === "logical") return { op: ast.op, partes: ast.operands };
  return { op: null, partes: [ast] };
}

const citaA = (e: Expr, nombre: string) => collectRefs(e).has(nombre);

function unir(op: "and" | "or" | null, partes: Expr[]): string {
  if (!partes.length) return "";
  if (partes.length === 1 || !op) return serializeExpression(partes[0]!);
  return serializeExpression({ kind: "logical", op, operands: partes });
}

/**
 * Quita del `relevant` las ramas de primer nivel que citan al origen. Si la expresión no se deja descomponer, o todas
 * sus ramas lo citan, queda vacía (la pregunta se muestra siempre), como antes.
 */
export function quitarRama(existente: string, origen: string): string {
  const r = ramas(existente.trim());
  if (!r) return "";
  return unir(r.op, r.partes.filter((p) => !citaA(p, origen)));
}

/**
 * Reemplaza por `nueva` las ramas de primer nivel que citan al origen (la primera toma su lugar; las demás se
 * quitan). Si ninguna lo cita o la expresión no se deja descomponer, la nueva reemplaza todo.
 */
export function reemplazarRama(existente: string, origen: string, nueva: string): string {
  const r = ramas(existente.trim());
  const nuevaAst = parseExpression(nueva);
  if (!r || !nuevaAst || !r.partes.some((p) => citaA(p, origen))) return nueva.trim();
  const out: Expr[] = [];
  let puesta = false;
  for (const p of r.partes) {
    if (!citaA(p, origen)) out.push(p);
    else if (!puesta) {
      out.push(nuevaAst);
      puesta = true;
    }
  }
  return unir(r.op, out);
}
