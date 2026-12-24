import { expect, test } from "vitest";
import { paraBuscar } from "./busqueda";

test("encuentra con tilde o sin ella", () => {
  expect(paraBuscar("Satisfacción del PÚBLICO")).toContain(paraBuscar(" publico "));
  expect(paraBuscar("Publico")).toBe(paraBuscar("público"));
  expect(paraBuscar(undefined)).toBe("");
});
