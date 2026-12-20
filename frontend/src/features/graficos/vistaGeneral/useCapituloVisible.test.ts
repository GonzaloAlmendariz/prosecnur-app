import { describe, expect, test } from "vitest";

import { filaQueSeLee } from "./useCapituloVisible";

describe("capítulo que se lee en el mosaico", () => {
  test("arriba de todo se lee la primera fila", () => {
    expect(filaQueSeLee([0, 400, 900], false)).toBe(0);
  });
  test("se lee la última cabecera que ya pasó el borde de arriba", () => {
    expect(filaQueSeLee([-700, -200, 20, 500], false)).toBe(2);
    expect(filaQueSeLee([-700, -200, 120, 500], false)).toBe(1);
  });
  test("al final del recorrido manda el último capítulo", () => {
    expect(filaQueSeLee([-900, -300, 200], true)).toBe(2);
  });
  test("sin filas no hay ninguno", () => {
    expect(filaQueSeLee([], false)).toBe(-1);
  });
});
