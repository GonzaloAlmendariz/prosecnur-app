import type { FlatCondition } from "./conditionAdapter";
import type { LogicCatalog, LogicScope } from "./builderTypes";
import { defaultPredicate, type PredicateKind } from "./operators";

export function defaultLiteralForPredicate(
  baseType: string,
  predicate: PredicateKind,
  catalog?: LogicCatalog,
): string {
  if (predicate.kind === "count") return "1";
  if (predicate.kind === "measure") return predicate.measure === "days" ? "30" : "1";
  if (predicate.kind === "text_fn") return "";
  if (predicate.kind === "selected" || predicate.kind === "not_selected") {
    return catalog?.items[0]?.name ?? "";
  }
  if ((baseType === "select_one" || baseType === "select_multiple") && catalog?.items[0]?.name) {
    return catalog.items[0].name;
  }
  if (baseType === "integer" || baseType === "decimal") return "0";
  if (baseType === "date") return "2026-01-01";
  if (baseType === "datetime") return "2026-01-01T00:00";
  if (baseType === "time") return "00:00";
  return "valor";
}

export function valueForPredicateTransition(
  next: PredicateKind,
  currentValue: FlatCondition["value"],
  baseType: string,
  catalog?: LogicCatalog,
): FlatCondition["value"] {
  if (next.kind === "presence") return { kind: "literal", raw: "" };
  if (currentValue.kind === "ref") {
    if (next.kind === "count") return { kind: "literal", raw: "1" };
    // "Está entre" compara con dos números escritos, no con otra respuesta.
    if (next.kind === "between") return { kind: "literal", raw: "0" };
    if (next.kind === "measure") return { kind: "literal", raw: defaultLiteralForPredicate(baseType, next) };
    return currentValue;
  }
  // Pasar de «incluye ‹opción›» a «tiene al menos N» (o al revés) cambia lo que significa el valor: un código no es
  // un número ni un número es, por fuerza, un código de la lista.
  if (next.kind === "count" && !/^\d+$/.test(currentValue.raw.trim())) return { kind: "literal", raw: "1" };
  if (next.kind === "measure" && !/^\d+$/.test(currentValue.raw.trim())) {
    return { kind: "literal", raw: defaultLiteralForPredicate(baseType, next) };
  }
  if (next.kind === "between" && !/^-?\d+(\.\d+)?$/.test(currentValue.raw.trim())) return { kind: "literal", raw: "0" };
  if ((next.kind === "selected" || next.kind === "not_selected") && catalog && !catalog.items.some((i) => i.name === currentValue.raw)) {
    return { kind: "literal", raw: defaultLiteralForPredicate(baseType, next, catalog) };
  }
  if (currentValue.raw.trim()) return currentValue;
  return {
    kind: "literal",
    raw: defaultLiteralForPredicate(baseType, next, catalog),
  };
}

export function buildDefaultCondition(scope: LogicScope): FlatCondition {
  const firstVar = scope.variables[0];
  const baseType = firstVar?.baseType ?? "text";
  const predicate = defaultPredicate(baseType);
  const catalog = firstVar?.listName ? scope.catalogsByListName.get(firstVar.listName) : undefined;

  return {
    variableName: firstVar?.name ?? "",
    predicate,
    value: {
      kind: "literal",
      raw: firstVar ? defaultLiteralForPredicate(baseType, predicate, catalog) : "",
    },
  };
}
