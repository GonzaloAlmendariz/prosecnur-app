import { describe, expect, it } from "vitest";
import { filtrosDeLaLamina } from "./filtrosDeLaLamina";
import { claveCategorias } from "./useCategoriasGrafico";

describe("las categorías de una lámina se piden con sus filtros (ADR 0157)", () => {
  it("el filtro del servicio y las reglas viajan como JSON; sin filtros, nada", () => {
    expect(filtrosDeLaLamina({ current_code: "acnur" })).toBe('{"current_code":"acnur"}');
    expect(filtrosDeLaLamina([{ variable: "sexo", op: "eq", value: "1" }])).toBe('[{"variable":"sexo","op":"eq","value":"1"}]');
    expect(filtrosDeLaLamina(undefined)).toBe("");
    expect(filtrosDeLaLamina({})).toBe("");
    expect(filtrosDeLaLamina([])).toBe("");
    expect(filtrosDeLaLamina("acnur")).toBe("");
  });

  it("dos servicios de la misma pregunta no comparten la memoria de categorías", () => {
    const acnur = claveCategorias("s", "active", "rep_servicios$srv_satisfaccion", "p_barras", filtrosDeLaLamina({ current_code: "acnur" }));
    const otra = claveCategorias("s", "active", "rep_servicios$srv_satisfaccion", "p_barras", filtrosDeLaLamina({ current_code: "otra" }));
    expect(acnur).not.toBe(otra);
    // Sin filtros la clave es la de siempre.
    expect(claveCategorias("s", "active", "b$p1", "g")).toBe("s|active|g|b$p1");
  });
});
