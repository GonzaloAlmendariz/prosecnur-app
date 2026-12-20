import { describe, expect, test } from "vitest";

import { filaQueSeLee } from "./useCapituloVisible";

describe("capítulo que se lee en el mosaico", () => {
  test("arriba de todo se lee la primera fila, aunque la segunda asome", () => {
    expect(filaQueSeLee([0, 200, 900], 300, "inicio")).toBe(0);
  });
  test("se lee la última cabecera que ya entró en el tercio de arriba", () => {
    expect(filaQueSeLee([-700, -200, 180, 500], 300)).toBe(2);
    expect(filaQueSeLee([-700, -200, 420, 900], 300)).toBe(1);
  });
  test("al final del recorrido manda el último capítulo", () => {
    expect(filaQueSeLee([-900, -300, 600], 300, "final")).toBe(2);
  });
  test("sin filas no hay ninguno", () => {
    expect(filaQueSeLee([], 300)).toBe(-1);
  });
});
