import { describe, expect, it } from "vitest";
import { parseType } from "../../parsing/parseType";
import type { BuilderNode } from "../../types";
import { aparienciaFecha, avisoObligatoria, conMiles, esSoloLectura, fechaDeParcial, respuestasPorDefecto } from "./columnasPrueba";

const nodo = (name: string, type: string, extra: Partial<BuilderNode> = {}) =>
  ({ name, kind: "question", typeInfo: parseType(type), appearance: "", ...extra }) as BuilderNode;

describe("columnas que respeta Probar", () => {
  it("default: valor literal y today(); una expresión no se adivina", () => {
    const outline = [
      nodo("pais", "select_one paises", { default: "pe" }),
      nodo("nota", "text", { default: "'sin dato'" }),
      nodo("fecha", "date", { default: "today()" }),
      nodo("calc", "integer", { default: "${a} + 1" }),
    ];
    const r = respuestasPorDefecto({ outline });
    expect(r.pais).toBe("pe");
    expect(r.nota).toBe("sin dato");
    expect(r.fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(r.calc).toBeUndefined();
  });

  it("read_only: yes, no y una condición", () => {
    expect(esSoloLectura({ read_only: "yes" }, {})).toBe(true);
    expect(esSoloLectura({ read_only: "" }, {})).toBe(false);
    expect(esSoloLectura({ read_only: "${a} = '1'" }, { a: "1" })).toBe(true);
    expect(esSoloLectura({ read_only: "${a} = '1'" }, { a: "2" })).toBe(false);
  });

  it("required_message reemplaza el aviso de obligatoria", () => {
    expect(avisoObligatoria({ required_message: "Indique la edad" })).toBe("Indique la edad");
    expect(avisoObligatoria({})).toBe("Falta esta respuesta para finalizar.");
  });

  it("year y month-year guardan el primer día y no borran lo que se está escribiendo", () => {
    expect(aparienciaFecha(nodo("f", "date", { appearance: "year" }))).toBe("year");
    expect(aparienciaFecha(nodo("f", "date", { appearance: "month-year" }))).toBe("month-year");
    expect(aparienciaFecha(nodo("f", "text", { appearance: "year" }))).toBeNull();
    expect(fechaDeParcial("year", "2024")).toBe("2024-01-01");
    expect(fechaDeParcial("year", "202")).toBe("202");
    expect(fechaDeParcial("month-year", "2024-07")).toBe("2024-07-01");
  });

  it("thousands-sep", () => {
    expect(conMiles("1234567")).toBe("1,234,567");
    expect(conMiles("-1234.5")).toBe("-1,234.5");
    expect(conMiles("12")).toBe("12");
  });
});
