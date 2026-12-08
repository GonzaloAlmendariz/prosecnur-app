// H8 y H16 de la guía de ejemplos (2026-12-08): la condición nueva no propone start, la segunda propone otra pregunta,
// y "es" de una opción escribe el código entre comillas.
import { describe, expect, it } from "vitest";
import { buildDefaultCondition, expandCondition, parseExpression, serializeExpression, tryFlattenCondition } from "./index";
import type { LogicScope } from "./builderTypes";

const scope: LogicScope = {
  variables: [
    { name: "start", label: "start", baseType: "start" },
    { name: "deviceid", label: "deviceid", baseType: "deviceid" },
    { name: "intro", label: "Bienvenida", baseType: "note" },
    { name: "sat_general", label: "Satisfacción", baseType: "select_one", listName: "sat" },
    { name: "edad", label: "Edad", baseType: "integer" },
  ],
  catalogsByListName: new Map([["sat", { listName: "sat", items: [{ name: "1", label: "Muy satisfecho", rowIndex: 0 }, { name: "2", label: "Satisfecho", rowIndex: 1 }] }]]),
};

describe("condición nueva (H8)", () => {
  it("no propone un dato automático ni una nota", () => {
    expect(buildDefaultCondition(scope).variableName).toBe("sat_general");
  });
  it("la segunda condición propone otra pregunta", () => {
    expect(buildDefaultCondition(scope, ["sat_general"]).variableName).toBe("edad");
  });
});

describe("códigos entre comillas (H16)", () => {
  it("es de una opción escribe '1'", () => {
    const c = buildDefaultCondition(scope);
    expect(serializeExpression(expandCondition(c))).toBe("${sat_general} = '1'");
  });
  it("una condición con comillas se relee y se vuelve a escribir igual", () => {
    const flat = tryFlattenCondition(parseExpression("${sat_general} != '2'")!);
    expect(flat).not.toBeNull();
    expect(serializeExpression(expandCondition(flat!))).toBe("${sat_general} != '2'");
  });
  it("un número sigue sin comillas", () => {
    const c = buildDefaultCondition(scope, ["sat_general"]);
    expect(serializeExpression(expandCondition({ ...c, value: { kind: "literal", raw: "18" } }))).toBe("${edad} = 18");
  });
});
