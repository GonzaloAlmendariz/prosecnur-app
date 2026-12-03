// El editor lee y reescribe la aritmética, `..` y las rutas con filtro de repetición que arma el armador por piezas
// (2026-12-03). Antes sólo el modo lectura las entendía y el editor las dejaba como texto crudo.
import { describe, expect, it } from "vitest";
import { parseExpression, parseExpressionStrict } from "./parse";
import { serializeExpression } from "./serialize";
import { evaluateExpr } from "./evaluate";

const vuelta = (x: string) => serializeExpression(parseExpressionStrict(x));

describe("aritmética en el modo de edición", () => {
  const casos: [string, string][] = [
    ["(${pago_agua} + ${ingreso})", "${pago_agua} + ${ingreso}"],
    ["${ingreso} mod 7", "${ingreso} mod 7"],
    ["${a} + ${b} * 2", "${a} + ${b} * 2"],
    ["(${a} + ${b}) * 2", "(${a} + ${b}) * 2"],
    ["${a} - ${b} - ${c}", "${a} - ${b} - ${c}"],
    ["${a} - (${b} - ${c})", "${a} - (${b} - ${c})"],
    ["${a} div (${b} * ${c})", "${a} div (${b} * ${c})"],
    ["int(decimal-date-time(today()) - decimal-date-time(${f}))", "int(decimal-date-time(today()) - decimal-date-time(${f}))"],
    ["selected-at(${programas}, position(..) - 1)", "selected-at(${programas}, position(..) - 1)"],
    ["${hacinamiento} div ${dormitorios} > 3", "${hacinamiento} div ${dormitorios} > 3"],
    [". = ${hombres} + ${mujeres}", ". = ${hombres} + ${mujeres}"],
  ];
  for (const [entrada, salida] of casos) {
    it(`lee y reescribe ${entrada}`, () => {
      expect(parseExpression(entrada)?.kind).not.toBe("raw");
      expect(vuelta(entrada)).toBe(salida);
      expect(vuelta(vuelta(entrada))).toBe(salida);
    });
  }

  it("leer y reescribir no cambia el resultado (IMC y per cápita)", () => {
    const imc = "round((${peso} div ((${talla} div 100) * (${talla} div 100))), 1)";
    const r = { peso: 70, talla: 175 };
    expect(evaluateExpr(parseExpressionStrict(vuelta(imc)), r)).toBe(evaluateExpr(parseExpressionStrict(imc), r));
    expect(evaluateExpr(parseExpressionStrict(imc), r)).toBe(22.9);
    const restas = "${a} - ${b} - ${c}";
    expect(evaluateExpr(parseExpressionStrict(vuelta(restas)), { a: 10, b: 3, c: 2 })).toBe(5);
    const anidada = "${a} - (${b} - ${c})";
    expect(evaluateExpr(parseExpressionStrict(vuelta(anidada)), { a: 10, b: 3, c: 2 })).toBe(9);
  });
});

describe("rutas con filtro de repetición", () => {
  const casos = [
    "/data/miembros[parentesco = 1]/edad_m",
    "count(/data/miembros[edad_m < 18])",
    "count(/data/miembros[edad_m >= 18 and sexo = 'f'])",
    "sum(/data/miembros/ingreso_m)",
  ];
  for (const e of casos) {
    it(`lee y reescribe ${e} sin cambios`, () => {
      expect(parseExpression(e)?.kind).not.toBe("raw");
      expect(vuelta(e)).toBe(e);
    });
  }

  it("un nombre suelto fuera de un filtro sigue sin aceptarse en el modo de edición", () => {
    expect(() => parseExpressionStrict("edad_m < 18")).toThrow();
    expect(parseExpression("edad_m < 18")?.kind).toBe("raw");
  });

  it("una ruta mal escrita no se acepta", () => {
    expect(() => parseExpressionStrict("/data/[x = 1]")).toThrow();
    expect(() => parseExpressionStrict("/data/miembros[edad_m < 18")).toThrow();
  });
});

describe("comparaciones dentro de aritmética o de otra comparación", () => {
  const casos = [
    "(${a} = 1) + (${b} = 1) + (${c} = 1)",
    "(${a} > 1) * 5",
    ". >= 1 and . <= 10 and (. > 0) * 2 = 2",
    "(${a} = 1) = (${b} = 1)",
  ];
  for (const e of casos) {
    it(`conserva los paréntesis de ${e}`, () => {
      expect(vuelta(e)).toBe(e);
    });
  }

  it("cuenta las condiciones cumplidas", () => {
    const e = vuelta("(${a} = 1) + (${b} = 1) + (${c} = 1)");
    expect(evaluateExpr(parseExpressionStrict(e), { a: 1, b: 2, c: 1 })).toBe(2);
  });
});
