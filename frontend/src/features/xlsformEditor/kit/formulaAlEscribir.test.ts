import { describe, expect, it } from "vitest";
import { nombresDelFormulario, revisarFormula } from "./formulaAlEscribir";

describe("revisarFormula: lo que no se aplica al escribir", () => {
  it("acepta expresiones completas, también las que el lector de la app no estructura", () => {
    expect(revisarFormula(". >= 1 and . <= 20").ok).toBe(true);
    expect(revisarFormula("round((decimal-date-time(${end}) - decimal-date-time(${start})) * 1440, 1)").ok).toBe(true);
    expect(revisarFormula("count(/data/miembros[edad >= 18])").ok).toBe(true);
    expect(revisarFormula("if(${p1} = 'a (b', 1, 0)").ok).toBe(true);
    expect(revisarFormula("").ok).toBe(true);
  });

  it("frena lo que está a medio escribir y dice por qué", () => {
    expect(revisarFormula("round(${a} * 2")).toEqual({ ok: false, causa: "Falta un paréntesis de cierre." });
    expect(revisarFormula("if(if(${a}, 1, 0")).toEqual({ ok: false, causa: "Faltan 2 paréntesis de cierre." });
    expect(revisarFormula("${a} + 1)")).toEqual({ ok: false, causa: "Sobra un paréntesis de cierre." });
    expect(revisarFormula("${a} = 'si")).toEqual({ ok: false, causa: "Falta cerrar unas comillas." });
    expect(revisarFormula("${edad >= 18").ok).toBe(false);
    expect(revisarFormula("${a} +")).toEqual({ ok: false, causa: "Termina en un operador: falta lo que va después." });
    expect(revisarFormula(". >= 1 and")).toEqual({ ok: false, causa: "Termina en un operador: falta lo que va después." });
    expect(revisarFormula("and . <= 3").ok).toBe(false);
  });

  it("con los códigos del formulario, una referencia que no existe no se aplica", () => {
    const nombres = nombresDelFormulario({ byRow: new Map([[1, { name: "edad" }], [2, { name: "n_miembros" }]]) });
    expect(revisarFormula("${edad} >= 18", nombres).ok).toBe(true);
    expect(revisarFormula("${edda} >= 18", nombres)).toEqual({ ok: false, causa: "No hay ninguna pregunta con el código edda." });
    // Dentro de un texto no es una referencia.
    expect(revisarFormula("concat('${x}', ${edad})", nombres).ok).toBe(true);
  });
});
