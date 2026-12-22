import { describe, expect, test } from "vitest";
import type { EntradaMiniatura } from "./loteMiniaturas";
import { dibujoEnCurso } from "./imagenCacheada";

const entrada = (e: Partial<EntradaMiniatura> = {}): EntradaMiniatura => ({
  estado: "ok", clave: "k1", src: "mini.png", imagen: "grande.png", anterior: null, error: null, ...e,
});

// H5 de la re-QA del formato (2026-12-03): al cambiar de formato el lienzo quedaba en la maqueta sin decir que la lámina
// se redibujaba. La maqueta lo dice mientras la miniatura de la clave vigente está pendiente.
describe("dibujoEnCurso", () => {
  test("pendiente con la clave vigente: se está dibujando", () => {
    expect(dibujoEnCurso(entrada({ estado: "pendiente" }), "k1")).toBe(true);
  });
  test("lista, con error, de otra clave o sin entrada: no", () => {
    expect(dibujoEnCurso(entrada(), "k1")).toBe(false);
    expect(dibujoEnCurso(entrada({ estado: "error" }), "k1")).toBe(false);
    expect(dibujoEnCurso(entrada({ estado: "pendiente" }), "k2")).toBe(false);
    expect(dibujoEnCurso(undefined, "k1")).toBe(false);
    expect(dibujoEnCurso(entrada({ estado: "pendiente" }), null)).toBe(false);
  });
});
