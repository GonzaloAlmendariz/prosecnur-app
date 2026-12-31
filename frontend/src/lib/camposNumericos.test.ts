// @vitest-environment happy-dom
import { afterEach, describe, expect, test } from "vitest";
import { admiteDecimales, conPuntoDecimal, instalarCamposNumericos } from "./camposNumericos";

function campo(atributos: Record<string, string>) {
  const input = document.createElement("input");
  input.type = "number";
  for (const [k, v] of Object.entries(atributos)) input.setAttribute(k, v);
  document.body.append(input);
  return input;
}

afterEach(() => { document.body.innerHTML = ""; });

describe("campos numéricos", () => {
  test("la rueda no cambia el número: el campo suelta el foco", () => {
    const retirar = instalarCamposNumericos();
    const input = campo({});
    input.focus();
    input.dispatchEvent(new WheelEvent("wheel", { bubbles: true }));
    expect(document.activeElement).not.toBe(input);
    retirar();
  });

  test("la coma vale como decimal solo donde hay decimales", () => {
    expect(admiteDecimales(campo({ step: "0.1" }))).toBe(true);
    expect(admiteDecimales(campo({ step: "any" }))).toBe(true);
    expect(admiteDecimales(campo({ step: "1" }))).toBe(false);
    expect(admiteDecimales(campo({}))).toBe(false);
  });

  test("al pegar, distingue el decimal de los miles", () => {
    expect(conPuntoDecimal(",")).toBe(".");
    expect(conPuntoDecimal("7,5")).toBe("7.5");
    expect(conPuntoDecimal("0,125")).toBe("0.125");
    expect(conPuntoDecimal("1,250")).toBeNull();
    expect(conPuntoDecimal("1,250,000")).toBeNull();
  });
});
