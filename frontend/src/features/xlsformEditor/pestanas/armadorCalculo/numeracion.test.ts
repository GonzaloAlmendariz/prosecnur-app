// M7 de la capacitación (2026-12-03): el selector del armador numera como la ficha, sin contar inicio ni fin.
import { describe, expect, test } from "vitest";
import { numerarComoLaFicha } from "./ArmadorCalculo";

describe("numerarComoLaFicha", () => {
  test("inicio, fin, cálculos y notas van sin número; las preguntas se cuentan desde 1", () => {
    const vars = ["start", "select_one", "note", "integer", "calculate", "text", "end"].map((baseType) => ({ baseType }));
    expect(numerarComoLaFicha(vars).map((x) => x.numero)).toEqual(["", "1", "", "2", "", "3", ""]);
  });
});
