import { describe, expect, it } from "vitest";
import { normalizarFuente } from "./normalizar";

/** `territorial` de cada variable de la fuente (`dashboard_tablero_fuente_territorial.R`). */
const fuenteCon = (variables: unknown[]) =>
  normalizarFuente({ ok: true, base: "principal", bases: ["principal"], bases_estudio: [], por_base: {}, casos: { cuentan: 400, con_peso: 400 }, ponderado: false, variables, avisos: [] });
const variable = (extra: Record<string, unknown>) => ({ variable: "A5", etiqueta: "Lugar de nacimiento", tipo: "unica", opciones: [], sirve_como_corte: true, categorias: [], ...extra });

describe("pregunta territorial en la fuente del tablero", () => {
  it("lee el nivel y las cuentas, también como llegan de R (cada valor en su caja)", () => {
    expect(fuenteCon([variable({ territorial: { nivel: "departamento", coinciden: 24, opciones: 27 } })]).variables[0].territorial).toEqual({ nivel: "departamento", coinciden: 24, opciones: 27 });
    expect(fuenteCon([variable({ territorial: { nivel: ["distrito"], coinciden: [43], opciones: [43] } })]).variables[0].territorial).toEqual({ nivel: "distrito", coinciden: 43, opciones: 43 });
  });

  it("sin territorio queda en null; con un nivel que no se conoce, también", () => {
    expect(fuenteCon([variable({ territorial: null })]).variables[0].territorial).toBeNull();
    expect(fuenteCon([variable({ territorial: {} })]).variables[0].territorial).toBeNull();
    expect(fuenteCon([variable({ territorial: { nivel: "manzana", coinciden: 3, opciones: 3 } })]).variables[0].territorial).toBeNull();
  });

  it("una fuente anterior, sin el campo, no lo inventa", () => {
    expect("territorial" in fuenteCon([variable({})]).variables[0]).toBe(false);
  });
});
