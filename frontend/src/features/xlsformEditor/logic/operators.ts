// =============================================================================
// logic/operators.ts — operadores y predicados disponibles según tipo
// =============================================================================
// Cada tipo XLSForm soporta un set distinto de operadores. Definirlo
// declarativamente aquí evita repartir la lógica por componentes.
//
// "Predicado" = forma de comparación con semántica especial:
//   - "compare" — `<lhs> <op> <rhs>` con op ∈ {=, !=, <, <=, >, >=}.
//   - "selected" — `selected(<lhs>, '<value>')` para select_multiple.
//   - "not_selected" — `not(selected(<lhs>, '<value>'))`.
//   - "count" — `count-selected(<lhs>) <op> N`: cuántas opciones marcó (E19 paso 2).
//   - "between" — `<lhs> >= a and <lhs> <= b`: está entre dos números, ambos incluidos.
// =============================================================================

import type { CompareOp } from "./ast";

export type PredicateKind =
  | { kind: "compare"; op: CompareOp; label: string }
  | { kind: "presence"; mode: "answered" | "empty"; label: string }
  | { kind: "selected"; label: string }
  | { kind: "not_selected"; label: string }
  | { kind: "count"; op: CompareOp; label: string }
  // `${x} >= a and ${x} <= b`: un rango con sus dos extremos incluidos (como en el Mapa, 2026-12-03).
  | { kind: "between"; label: string };

/**
 * Devuelve la lista de predicados disponibles para un tipo base. El orden
 * es el orden en que se ofrecen al usuario en el OperatorPicker — se
 * pone primero el más común.
 */
export function predicatesForType(
  baseType: string,
  options: { includePresence?: boolean } = {},
): PredicateKind[] {
  const presence: PredicateKind[] = options.includePresence
    ? [
        { kind: "presence", mode: "answered", label: "tiene respuesta" },
        { kind: "presence", mode: "empty", label: "está vacía" },
      ]
    : [];
  switch (baseType) {
    case "select_one":
      return [
        { kind: "compare", op: "=", label: "es" },
        { kind: "compare", op: "!=", label: "no es" },
        ...presence,
      ];
    case "select_multiple":
      return [
        { kind: "selected", label: "incluye" },
        { kind: "not_selected", label: "no incluye" },
        { kind: "count", op: ">=", label: "marcó al menos" },
        { kind: "count", op: "<=", label: "marcó máximo" },
        { kind: "count", op: "=", label: "marcó exactamente" },
        ...presence,
      ];
    case "integer":
    case "decimal":
    case "range":
    // Un cálculo puede dar un número (la edad desde la fecha de nacimiento): se compara como uno. "igual a" sigue
    // sirviendo para un cálculo que da un texto o un código.
    case "calculate":
      return [
        { kind: "compare", op: "=", label: "igual a" },
        { kind: "compare", op: "!=", label: "distinto de" },
        { kind: "compare", op: ">", label: "mayor que" },
        { kind: "compare", op: ">=", label: "mayor o igual" },
        { kind: "compare", op: "<", label: "menor que" },
        { kind: "compare", op: "<=", label: "menor o igual" },
        { kind: "between", label: "está entre" },
        ...presence,
      ];
    case "date":
    case "datetime":
    case "time":
      return [
        { kind: "compare", op: "=", label: "igual a" },
        { kind: "compare", op: "!=", label: "distinto de" },
        { kind: "compare", op: "<", label: "antes de" },
        { kind: "compare", op: "<=", label: "antes o igual a" },
        { kind: "compare", op: ">", label: "después de" },
        { kind: "compare", op: ">=", label: "después o igual a" },
        ...presence,
      ];
    case "text":
    case "":
      return [
        { kind: "compare", op: "=", label: "es" },
        { kind: "compare", op: "!=", label: "no es" },
        ...presence,
      ];
    default:
      return [
        { kind: "compare", op: "=", label: "es" },
        { kind: "compare", op: "!=", label: "no es" },
        ...presence,
      ];
  }
}

/** Predicado por defecto cuando creamos una condición nueva. */
export function defaultPredicate(baseType: string): PredicateKind {
  const list = predicatesForType(baseType);
  return list[0] ?? { kind: "compare", op: "=", label: "es" };
}

/** Identidad estable para usar como key en React. */
export function predicateKey(p: PredicateKind): string {
  if (p.kind === "compare") return `cmp:${p.op}`;
  if (p.kind === "presence") return `presence:${p.mode}`;
  if (p.kind === "count") return `count:${p.op}`;
  if (p.kind === "between") return "between";
  return p.kind;
}
