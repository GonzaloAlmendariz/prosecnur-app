import { describe, expect, it } from "vitest";
import { filasConComparados } from "./filasComparadas";

describe("filasConComparados", () => {
  const puestos = [
    { id: "a", fila: 0, alto: 2 },
    { id: "b", fila: 2, alto: 3 },
    { id: "c", fila: 5, alto: 1 },
  ];

  it("sin bloques comparados la rejilla conserva sus filas declaradas", () => {
    expect(filasConComparados(puestos, new Set())).toBeNull();
  });

  it("solo las filas del bloque comparado crecen con su contenido", () => {
    expect(filasConComparados(puestos, new Set(["b"]))).toBe(
      ["var(--tb-fila)", "var(--tb-fila)", "minmax(var(--tb-fila), auto)", "minmax(var(--tb-fila), auto)", "minmax(var(--tb-fila), auto)", "var(--tb-fila)"].join(" "),
    );
  });
});
