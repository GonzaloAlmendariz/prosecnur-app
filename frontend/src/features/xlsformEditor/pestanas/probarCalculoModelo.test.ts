import { describe, expect, test } from "vitest";
import { ejemploPorTipo, valoresDePrueba } from "./probarCalculoModelo";
import { evaluarRestriccion } from "../logic/probarRestriccion";

describe("valores de prueba de un cálculo", () => {
  test('un cálculo o una variable sin tipo recibe un número, no "ejemplo"', () => {
    expect(ejemploPorTipo("calculate", [])).toBe("3");
    expect(ejemploPorTipo("", [])).toBe("3");
    expect(ejemploPorTipo("text", [])).toBe("ejemplo");
  });

  test("lo tecleado se conserva aunque la estructura cambie al guardar", () => {
    const tipo = () => ({ base: "integer", opciones: [] });
    const antes = valoresDePrueba(["a", "b"], { a: "12" }, tipo);
    expect(antes).toEqual({ a: "12", b: "3" });
    // Tras guardar, el borrador agrega una variable nueva: la tecleada sigue igual.
    expect(valoresDePrueba(["a", "b", "c"], { a: "12" }, tipo)).toEqual({ a: "12", b: "3", c: "3" });
  });
});

describe("el ejemplo de un número respeta la restricción de su pregunta (D5)", () => {
  const acepta = (c: string) => (v: string) => evaluarRestriccion(c, v, {}, "edad") === "acepta";
  test("edad de 18 a 65: entra 30, no 3", () => {
    expect(ejemploPorTipo("integer", [], acepta(". >= 18 and . <= 65"))).toBe("30");
  });
  test("sin restricción, o si ninguno pasa, sigue 3", () => {
    expect(ejemploPorTipo("integer", [])).toBe("3");
    expect(ejemploPorTipo("integer", [], () => false)).toBe("3");
  });
  test("valoresDePrueba usa la restricción que trae el tipo", () => {
    const v = valoresDePrueba(["edad"], {}, () => ({ base: "integer", opciones: [], acepta: acepta(". > 100") }));
    expect(v).toEqual({ edad: "1000" });
  });
});
