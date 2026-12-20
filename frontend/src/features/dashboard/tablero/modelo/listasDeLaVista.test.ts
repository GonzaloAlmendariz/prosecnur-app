/**
 * Las escenas de un recorrido leen las listas de opciones de la base activa y, para las preguntas que esa base no tiene,
 * las de las otras bases: la satisfacción de los estudiantes en un tablero que parte de Docentes encontraba ninguna lista,
 * se pintaba por posición y "SIN INF" tomaba el tono más oscuro.
 */
import { describe, expect, it } from "vitest";
import { listasDeLaVista } from "./contratoVista";

const lista = (nombre: string, noSustantivas: string[] = []) => ({ lista: nombre, escala: true, opciones: ["1", "2", "3", "8"], noSustantivas });

describe("listas de la vista", () => {
  it("suma las preguntas de otras bases y, ante la misma pregunta, gana la activa", () => {
    const listas = listasDeLaVista({
      activa: "Docentes",
      listas: {
        Docentes: { p7: lista("lst_p7", ["8"]) },
        Estudiantes: { p9: lista("lst_p9", ["8"]), p7: lista("otra") },
      },
    });
    expect(listas?.p9?.noSustantivas).toEqual(["8"]);
    expect(listas?.p7?.lista).toBe("lst_p7");
  });

  it("con una sola base devuelve sus listas tal cual", () => {
    const propias = { p7: lista("lst_p7") };
    expect(listasDeLaVista({ activa: "Docentes", listas: { Docentes: propias } })).toBe(propias);
    expect(listasDeLaVista({ activa: null, listas: undefined })).toBeUndefined();
  });
});
