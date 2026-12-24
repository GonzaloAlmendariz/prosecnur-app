import { expect, test } from "vitest";
import { contarCambios } from "./contarCambios";

test("cuenta datos distintos, no filas vacías ni identificadores", () => {
  const guardado = { nombre: "", filas: [{ id: "a", valor: "1" }] };
  expect(contarCambios(guardado, { nombre: "", filas: [{ id: "b", valor: "1" }] })).toBe(0);
  expect(contarCambios(guardado, { nombre: "", filas: [{ id: "b", valor: "1" }, { id: "c", valor: "" }] })).toBe(0);
  expect(contarCambios(guardado, { nombre: "Medición", filas: [{ id: "b", valor: "2" }] })).toBe(2);
  expect(contarCambios(guardado, { nombre: "", filas: [] })).toBe(1);
});
