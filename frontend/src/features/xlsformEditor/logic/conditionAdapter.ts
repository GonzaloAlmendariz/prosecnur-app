// =============================================================================
// logic/conditionAdapter.ts — adapter AST ↔ "condición plana" del builder
// =============================================================================
// El builder visual maneja "condiciones" planas (`{ variable, predicate,
// value }`) más fáciles de bindear a UI. Este adapter las convierte a/desde
// el AST canónico — sin él cada componente reescribiría la misma lógica.
//
// Una condición simple es UNA de:
//   1. `${var} <op> 'value'`           → kind=compare
//   2. `${var} <op> N`                  → kind=compare con número
//   3. `${var} <op> ${otherVar}`        → kind=compare con ref como rhs
//   4. `selected(${var}, 'value')`      → kind=selected
//   5. `not(selected(${var}, 'value'))` → kind=not_selected
//   6. `count-selected(${var}) <op> N`  → kind=count (cuántas opciones marcó)
//   7. `${var} >= a and ${var} <= b`    → kind=between (está entre a y b; `value2` es b)
//   8. `string-length(${var}) <op> N`   → kind=measure, measure=length
//   9. `today() - ${var} <op> N`        → kind=measure, measure=days
//  10. `starts-with(${var}, 'x')`, `contains(${var}, 'x')` → kind=text_fn
//  11. `position(..) <op> N`            → variableName = VUELTA (el número de esta vuelta, C6)
//
// Cualquier otra forma se considera "compleja" y se trata con el árbol
// AND/OR/NOT directamente — no se aplana.
// =============================================================================

import type { Expr, LogicalOp } from "./ast";
import { MEDIDAS, type PredicateKind } from "./operators";

/**
 * Nombre de la variable virtual "el número de esta vuelta" (`position(..)`). No es un nombre válido de XLSForm, así
 * que no choca con ninguna pregunta; se escribe siempre como `position(..)`, nunca como `${@vuelta}`.
 */
export const VUELTA = "@vuelta";
const POSICION: Expr = { kind: "call", name: "position", args: [{ kind: "call", name: "@padre", args: [] }] };
const esPosicion = (e: Expr) => e.kind === "call" && e.name === "position" && e.args.length === 1
  && e.args[0]!.kind === "call" && e.args[0]!.name === "@padre" && e.args[0]!.args.length === 0;
/** `position(..)` como la referencia a la variable virtual; el resto, igual. */
const conVuelta = (e: Expr): Expr => (esPosicion(e) ? { kind: "ref", name: VUELTA } : e);

/**
 * Una condición simple — la unidad atómica del builder. `value` es el
 * lado derecho: literal o referencia a otra variable.
 */
export type FlatCondition = {
  variableName: string;
  predicate: PredicateKind;
  /** Valor del rhs. Si `kind=ref`, apunta a otra variable. */
  value:
    | { kind: "literal"; raw: string }
    | { kind: "ref"; variableName: string };
  /** Solo en "está entre": el extremo superior. */
  value2?: { kind: "literal"; raw: string };
};

/**
 * Intenta aplanar `expr` a una condición simple. Si la forma no encaja en
 * los 5 patrones soportados, devuelve `null` y el caller maneja el caso
 * "compleja" usando el AST tal cual.
 */
export function tryFlattenCondition(expr: Expr): FlatCondition | null {
  // Patrón 11: el número de esta vuelta comparado con una cifra (o en un rango) se lee como una variable más.
  if (expr.kind === "compare" && esPosicion(expr.left) && expr.right.kind === "literal" && typeof expr.right.value === "number") {
    return aplanar({ ...expr, left: conVuelta(expr.left) });
  }
  if (expr.kind === "logical" && expr.op === "and" && expr.operands.length === 2
      && expr.operands.every((o) => o.kind === "compare" && esPosicion(o.left))) {
    return aplanar({ ...expr, operands: expr.operands.map((o) => (o.kind === "compare" ? { ...o, left: conVuelta(o.left) } : o)) });
  }
  return aplanar(expr);
}

function aplanar(expr: Expr): FlatCondition | null {
  // Patrón 7: ${var} >= a and ${var} <= b
  if (expr.kind === "logical" && expr.op === "and" && expr.operands.length === 2) {
    const [bajo, alto] = expr.operands;
    if (bajo?.kind === "compare" && alto?.kind === "compare" && bajo.op === ">=" && alto.op === "<=" &&
        bajo.left.kind === "ref" && alto.left.kind === "ref" && bajo.left.name === alto.left.name &&
        bajo.right.kind === "literal" && alto.right.kind === "literal" &&
        numeroOVacio(bajo.right.value) && numeroOVacio(alto.right.value)) {
      return {
        variableName: bajo.left.name,
        predicate: { kind: "between", label: "está entre" },
        value: { kind: "literal", raw: String(bajo.right.value) },
        value2: { kind: "literal", raw: String(alto.right.value) },
      };
    }
  }
  // Patrón 4: selected(${var}, 'value')
  if (expr.kind === "call" && expr.name === "selected" && expr.args.length === 2) {
    const v = expr.args[0]!;
    const val = expr.args[1]!;
    if (v.kind === "ref" && val.kind === "literal") {
      return {
        variableName: v.name,
        predicate: { kind: "selected", label: "incluye" },
        value: { kind: "literal", raw: String(val.value) },
      };
    }
  }
  // Patrón 5: not(selected(${var}, 'value'))
  if (expr.kind === "not" && expr.operand.kind === "call" &&
      expr.operand.name === "selected" && expr.operand.args.length === 2) {
    const v = expr.operand.args[0]!;
    const val = expr.operand.args[1]!;
    if (v.kind === "ref" && val.kind === "literal") {
      return {
        variableName: v.name,
        predicate: { kind: "not_selected", label: "no incluye" },
        value: { kind: "literal", raw: String(val.value) },
      };
    }
  }
  // Patrón 6: count-selected(${var}) <op> N
  if (expr.kind === "compare" && expr.left.kind === "call" && expr.left.name === "count-selected" &&
      expr.left.args.length === 1 && expr.left.args[0]!.kind === "ref" && expr.right.kind === "literal" &&
      (expr.op === ">=" || expr.op === "<=" || expr.op === "=")) {
    const label = { ">=": "marcó al menos", "<=": "marcó máximo", "=": "marcó exactamente" }[expr.op];
    return {
      variableName: (expr.left.args[0] as Extract<Expr, { kind: "ref" }>).name,
      predicate: { kind: "count", op: expr.op, label },
      value: { kind: "literal", raw: String(expr.right.value) },
    };
  }
  // Patrones 8 y 9: el largo de un texto o los días desde una fecha, comparados con un número.
  if (expr.kind === "compare" && expr.right.kind === "literal" && typeof expr.right.value === "number") {
    const medida = medidaDe(expr.left);
    const op = expr.op;
    const conocida = medida ? MEDIDAS[medida.measure].find((m) => m.op === op) : undefined;
    if (medida && conocida) {
      return {
        variableName: medida.variableName,
        predicate: { kind: "measure", measure: medida.measure, op, label: conocida.label },
        value: { kind: "literal", raw: String(expr.right.value) },
      };
    }
  }
  // Patrón 10: starts-with / contains con un texto escrito.
  if (expr.kind === "call" && (expr.name === "starts-with" || expr.name === "contains") && expr.args.length === 2 &&
      expr.args[0]!.kind === "ref" && expr.args[1]!.kind === "literal") {
    return {
      variableName: expr.args[0]!.name,
      predicate: { kind: "text_fn", fn: expr.name, label: expr.name === "starts-with" ? "empieza con" : "contiene" },
      value: { kind: "literal", raw: String(expr.args[1]!.value) },
    };
  }
  // Patrones 1-3: compare con ref como lhs
  if (expr.kind === "compare" && expr.left.kind === "ref") {
    const variableName = expr.left.name;
    if (expr.right.kind === "literal") {
      if (expr.right.value === "" && (expr.op === "!=" || expr.op === "=")) {
        return {
          variableName,
          predicate: {
            kind: "presence",
            mode: expr.op === "!=" ? "answered" : "empty",
            label: expr.op === "!=" ? "tiene respuesta" : "está vacía",
          },
          value: { kind: "literal", raw: "" },
        };
      }
      // Un código entre comillas (`${x} = '1'`) es la comparación "es" de una opción o un texto, y vuelve a escribirse
      // con sus comillas (H16, 2026-12-08).
      const esTexto = typeof expr.right.value === "string" && (expr.op === "=" || expr.op === "!=");
      return {
        variableName,
        predicate: { kind: "compare", op: expr.op, label: esTexto ? (expr.op === "=" ? "es" : "no es") : opLabel(expr.op) },
        value: { kind: "literal", raw: String(expr.right.value) },
      };
    }
    if (expr.right.kind === "ref") {
      return {
        variableName,
        predicate: { kind: "compare", op: expr.op, label: opLabel(expr.op) },
        value: { kind: "ref", variableName: expr.right.name },
      };
    }
    // `${fecha} < today()`: la fecha de hoy viaja como el literal HOY (E19 paso 6).
    if (expr.right.kind === "call" && expr.right.name === "today" && expr.right.args.length === 0) {
      return {
        variableName,
        predicate: { kind: "compare", op: expr.op, label: opLabel(expr.op) },
        value: { kind: "literal", raw: HOY },
      };
    }
  }
  return null;
}

/** `string-length(${x})` o `today() - ${x}`: qué se mide y de qué pregunta. */
function medidaDe(e: Expr): { measure: "length" | "days"; variableName: string } | null {
  if (e.kind !== "call") return null;
  if (e.name === "string-length" && e.args.length === 1 && e.args[0]!.kind === "ref") {
    return { measure: "length", variableName: e.args[0]!.name };
  }
  const [a, b] = e.args;
  if (e.name === "-" && e.args.length === 2 && a?.kind === "call" && a.name === "today" && a.args.length === 0 && b?.kind === "ref") {
    return { measure: "days", variableName: b.name };
  }
  return null;
}

/** Un extremo de "está entre": un número, o vacío mientras se escribe (sin él la fila se partiría en dos). */
const numeroOVacio = (v: string | number | boolean) => typeof v === "number" || v === "";

/** Valor literal que representa «hoy» (`today()`) en una condición sobre una fecha. */
export const HOY = "today()";

/**
 * Convierte una `FlatCondition` de vuelta al AST. Inversa exacta de
 * `tryFlattenCondition` — round-trip estable.
 */
export function expandCondition(cond: FlatCondition): Expr {
  const lhs: Expr = cond.variableName === VUELTA ? POSICION : { kind: "ref", name: cond.variableName };
  if (cond.predicate.kind === "presence") {
    return {
      kind: "compare",
      op: cond.predicate.mode === "answered" ? "!=" : "=",
      left: lhs,
      right: { kind: "literal", value: "" },
    };
  }
  // Si la pred es selected/not_selected, ignoramos el operador del compare. Su valor es SIEMPRE un código de opción:
  // va como texto, `selected(${x}, '1')`, nunca como el número 1 (E19 paso 4).
  if (cond.predicate.kind === "selected") {
    return {
      kind: "call",
      name: "selected",
      args: [lhs, codigoExpr(cond.value)],
    };
  }
  if (cond.predicate.kind === "count") {
    const n = cond.value.kind === "literal" && /^\d+$/.test(cond.value.raw.trim()) ? Number(cond.value.raw.trim()) : 1;
    return {
      kind: "compare",
      op: cond.predicate.op,
      left: { kind: "call", name: "count-selected", args: [lhs] },
      right: { kind: "literal", value: n },
    };
  }
  if (cond.predicate.kind === "measure") {
    const n = cond.value.kind === "literal" && /^\d+$/.test(cond.value.raw.trim()) ? Number(cond.value.raw.trim()) : 0;
    const left: Expr = cond.predicate.measure === "length"
      ? { kind: "call", name: "string-length", args: [lhs] }
      : { kind: "call", name: "-", args: [{ kind: "call", name: "today", args: [] }, lhs] };
    return { kind: "compare", op: cond.predicate.op, left, right: { kind: "literal", value: n } };
  }
  if (cond.predicate.kind === "text_fn") {
    // El texto buscado va siempre entre comillas, aunque sea un número ("empieza con 9").
    return { kind: "call", name: cond.predicate.fn, args: [lhs, codigoExpr(cond.value)] };
  }
  if (cond.predicate.kind === "between") {
    return {
      kind: "logical",
      op: "and",
      operands: [
        { kind: "compare", op: ">=", left: lhs, right: valueExpr(cond.value) },
        { kind: "compare", op: "<=", left: lhs, right: valueExpr(cond.value2 ?? { kind: "literal", raw: "" }) },
      ],
    };
  }
  if (cond.predicate.kind === "not_selected") {
    return {
      kind: "not",
      operand: {
        kind: "call",
        name: "selected",
        args: [lhs, codigoExpr(cond.value)],
      },
    };
  }
  // "es" y "no es" comparan con un código de opción o un texto: van entre comillas, `${x} = '1'`, como enseña la
  // Sesión 1 (H16, 2026-12-08). "igual a" de un número sigue sin comillas.
  const conCodigo = cond.predicate.kind === "compare" && (cond.predicate.label === "es" || cond.predicate.label === "no es")
    && cond.value.kind === "literal" && cond.value.raw !== HOY;
  return {
    kind: "compare",
    op: cond.predicate.op,
    left: lhs,
    right: conCodigo ? codigoExpr(cond.value) : valueExpr(cond.value),
  };
}

// ----------------------------------------------------------------------------
// Constraint: el lhs es siempre `.` (current value de la pregunta misma).
// El rhs sigue siendo literal o ref a otra variable.
// ----------------------------------------------------------------------------

export type FlatConstraint = {
  predicate: PredicateKind;
  value:
    | { kind: "literal"; raw: string }
    | { kind: "ref"; variableName: string };
};

/**
 * Aplana una expresión constraint a un par {predicado, valor} cuando
 * encaja en `. <op> X`. Si no, devuelve null y el caller usa la caja
 * read-only.
 */
export function tryFlattenConstraint(expr: Expr): FlatConstraint | null {
  if (expr.kind === "compare" && expr.left.kind === "current") {
    if (expr.right.kind === "literal") {
      return {
        predicate: { kind: "compare", op: expr.op, label: opLabel(expr.op) },
        value: { kind: "literal", raw: String(expr.right.value) },
      };
    }
    if (expr.right.kind === "ref") {
      return {
        predicate: { kind: "compare", op: expr.op, label: opLabel(expr.op) },
        value: { kind: "ref", variableName: expr.right.name },
      };
    }
  }
  return null;
}

/** Inversa de `tryFlattenConstraint`. Solo soporta compare (no selected). */
export function expandConstraint(c: FlatConstraint): Expr {
  if (c.predicate.kind !== "compare") {
    // Defensivo — los predicados selected/not_selected no aplican a `.`.
    // Caemos a `=` para no romper.
    return {
      kind: "compare",
      op: "=",
      left: { kind: "current" },
      right: valueExpr(c.value),
    };
  }
  return {
    kind: "compare",
    op: c.predicate.op,
    left: { kind: "current" },
    right: valueExpr(c.value),
  };
}

// =============================================================================
// LogicTree: árbol con grupos AND/OR mezclados — F3 del revamp
// =============================================================================
// El builder visual del relevant cae en modo "AVANZADA" cuando la fórmula
// tiene mezclas AND/OR o anidamientos (limitación del flat condition). El
// árbol soporta grupos arbitrarios y permite editar visualmente el patrón
// más común de skip logic:
//
//   ${p1} != '2' and ${p8} != '2' and (selected(${p7}, '4') or selected(${p7}, '5'))
//
// Lo no soportado (regex, jr:choice-name, fórmulas complejas) cae al nodo
// `raw` con la expresión original — al serializar se preserva tal cual.
// =============================================================================

/** Nodo del árbol. */
export type LogicTree =
  | { kind: "leaf"; condition: FlatCondition }
  | { kind: "group"; op: LogicalOp; children: LogicTree[] }
  | { kind: "raw"; expr: Expr };

/**
 * Construye un `LogicTree` desde un `Expr`. Recursivo:
 *   · `logical` (AND/OR) → group con hijos procesados (concatenando
 *     subgrupos del mismo operador para mantener el árbol plano por nivel).
 *   · `compare`, `selected`, `not(selected)` → leaf.
 *   · todo lo demás → raw.
 *
 * Esta función SIEMPRE devuelve un árbol — no devuelve null. La caja
 * read-only del builder se decide cuando el árbol consiste en un único
 * nodo `raw` sin estructura editable.
 */
export function tryBuildLogicTree(expr: Expr): LogicTree {
  // Caso 1: grupo lógico. Aplanar subgrupos del mismo operador para evitar
  // árboles innecesariamente profundos (`(a and b) and c` → `a and b and c`).
  if (expr.kind === "logical") {
    const children: LogicTree[] = [];
    for (const operand of expr.operands) {
      const sub = tryBuildLogicTree(operand);
      if (sub.kind === "group" && sub.op === expr.op) {
        // Misma operación → absorber hijos.
        children.push(...sub.children);
      } else {
        children.push(sub);
      }
    }
    return { kind: "group", op: expr.op, children };
  }
  // Caso 2: hoja simple (compare, selected, not(selected)).
  const flat = tryFlattenCondition(expr);
  if (flat) return { kind: "leaf", condition: flat };
  // Caso 3: cualquier otra cosa (regex, count-selected, not arbitrario,
  // raw) → preservar el AST original sin tocarlo.
  return { kind: "raw", expr };
}

/**
 * Inversa de `tryBuildLogicTree` — serializa de vuelta a `Expr`. Un árbol
 * con un único leaf devuelve la expresión simple; un grupo con un solo
 * hijo se colapsa al hijo. Round-trip estable para árboles construidos
 * por el builder.
 */
export function treeToExpr(tree: LogicTree): Expr {
  if (tree.kind === "leaf") return expandCondition(tree.condition);
  if (tree.kind === "raw") return tree.expr;
  // group
  if (tree.children.length === 0) {
    // Defensivo: grupo vacío. Devolvemos `true` (literal) para no romper.
    return { kind: "literal", value: true };
  }
  if (tree.children.length === 1) {
    return treeToExpr(tree.children[0]!);
  }
  return {
    kind: "logical",
    op: tree.op,
    operands: tree.children.map(treeToExpr),
  };
}

/**
 * Detecta el patrón "selected(v, 'a') or selected(v, 'b') or …" y devuelve
 * la lista colapsada `{variable, values}`. Útil para que el render
 * compacte un grupo OR de varios `selected` a una pill "v incluye {a,b,c}".
 * Si el grupo no encaja (variables distintas, leaves no-selected), devuelve
 * null.
 */
export function detectMultiSelected(group: LogicTree): {
  variableName: string;
  values: string[];
} | null {
  if (group.kind !== "group" || group.op !== "or") return null;
  if (group.children.length < 2) return null;
  let variableName: string | null = null;
  const values: string[] = [];
  for (const child of group.children) {
    if (child.kind !== "leaf") return null;
    const cond = child.condition;
    if (cond.predicate.kind !== "selected") return null;
    if (cond.value.kind !== "literal") return null;
    if (variableName == null) variableName = cond.variableName;
    else if (variableName !== cond.variableName) return null;
    values.push(cond.value.raw);
  }
  return variableName ? { variableName, values } : null;
}

/** Construye un grupo OR equivalente a "v incluye {a,b,c}". */
export function expandMultiSelected(variableName: string, values: string[]): LogicTree {
  return {
    kind: "group",
    op: "or",
    children: values.map((raw) => ({
      kind: "leaf",
      condition: {
        variableName,
        predicate: { kind: "selected", label: "incluye" },
        value: { kind: "literal", raw },
      },
    })),
  };
}

/** Código de opción como literal de texto (referencias a otra pregunta, tal cual). */
function codigoExpr(v: FlatCondition["value"]): Expr {
  return v.kind === "ref" ? { kind: "ref", name: v.variableName } : { kind: "literal", value: v.raw };
}

function valueExpr(v: FlatCondition["value"]): Expr {
  if (v.kind === "ref") return { kind: "ref", name: v.variableName };
  // Detección heurística de tipo del literal — si es un número parseable
  // sin perder precisión, lo emitimos como número; si es 'true'/'false'
  // lo emitimos boolean; si no, string.
  const raw = v.raw;
  if (raw === HOY) return { kind: "call", name: "today", args: [] };
  if (raw === "true" || raw === "false") {
    return { kind: "literal", value: raw === "true" };
  }
  if (raw !== "" && !isNaN(Number(raw)) && raw === String(Number(raw))) {
    return { kind: "literal", value: Number(raw) };
  }
  return { kind: "literal", value: raw };
}

function opLabel(op: string): string {
  switch (op) {
    case "=":
      return "igual a";
    case "!=":
      return "distinto de";
    case "<":
      return "menor que";
    case "<=":
      return "menor o igual";
    case ">":
      return "mayor que";
    case ">=":
      return "mayor o igual";
    default:
      return op;
  }
}
