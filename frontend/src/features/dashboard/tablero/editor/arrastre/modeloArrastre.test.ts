import { describe, expect, it, vi } from "vitest";
import { alSoltarPregunta, casillaAcepta } from "./modeloArrastre";

const opciones = [
  { valor: "sexo", rotulo: "Sexo" },
  { valor: "edad", rotulo: "Edad", causa: "Ya es la pregunta del bloque." },
];

describe("arrastre de una pregunta de la biblioteca", () => {
  it("una casilla acepta solo las preguntas que su desplegable ofrece sin causa", () => {
    expect(casillaAcepta({ opciones }, "sexo")).toBe(true);
    expect(casillaAcepta({ opciones }, "edad")).toBe(false);
    expect(casillaAcepta({ opciones }, "distrito")).toBe(false);
  });

  it("soltar en el lienzo añade el bloque; en una casilla, corre su acción; fuera, nada", () => {
    const enElLienzo = vi.fn();
    const alSoltar = vi.fn();
    expect(alSoltarPregunta({ tipo: "lienzo" }, "sexo", enElLienzo)).toBe("lienzo");
    expect(enElLienzo).toHaveBeenCalledWith("sexo");
    expect(alSoltarPregunta({ tipo: "casilla", soltar: { opciones, alSoltar } }, "sexo", enElLienzo)).toBe("casilla");
    expect(alSoltar).toHaveBeenCalledWith("sexo");
    expect(alSoltarPregunta(null, "sexo", enElLienzo)).toBe("nada");
    expect(enElLienzo).toHaveBeenCalledTimes(1);
  });

  it("una casilla que no acepta la pregunta no hace nada", () => {
    const alSoltar = vi.fn();
    expect(alSoltarPregunta({ tipo: "casilla", soltar: { opciones, alSoltar } }, "edad", vi.fn())).toBe("nada");
    expect(alSoltar).not.toHaveBeenCalled();
  });
});
