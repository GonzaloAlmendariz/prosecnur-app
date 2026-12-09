import { describe, expect, it } from "vitest";
import { estadoVisible } from "./BarraDelModo";

describe("el chip de estado de la barra sin corte", () => {
  it("'Al día' sin ningún corte no se pinta; con corte, sí", () => {
    expect(estadoVisible({ clave: "al-dia" }, "", false)).toBe(false);
    expect(estadoVisible({ clave: "al-dia" }, "16/11/26 18:30", false)).toBe(true);
  });

  it("mientras se lee el proyecto o con otro estado, se ve", () => {
    expect(estadoVisible({ clave: "al-dia" }, "", true)).toBe(true);
    expect(estadoVisible({ clave: "fallo" }, "", false)).toBe(true);
    expect(estadoVisible({ clave: "preparando", porRecalcular: true }, "", false)).toBe(true);
  });
});
