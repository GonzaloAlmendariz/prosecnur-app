import { describe, expect, it } from "vitest";
import { clavesQueCierran, etapasCerradasDe } from "./etapasDeMaterial";

describe("etapasCerradasDe", () => {
  it("lee las secciones de antes como etapas en los tipos que pasaron a las cinco etapas", () => {
    expect(etapasCerradasDe({ tipo: "correo", secciones_cerradas: ["origen", "material", "entrega"] })).toEqual(
      expect.arrayContaining(["preparacion", "salida", "cierre"]),
    );
  });

  it("conserva tal cual las secciones de la supervisión, que no pasó a las cinco etapas", () => {
    const supervision = { tipo: "supervision" as const, secciones_cerradas: ["columnas", "entrega"] };
    expect(etapasCerradasDe(supervision)).toEqual(["columnas", "entrega"]);
    expect(clavesQueCierran(supervision, "columnas")).toEqual(["columnas"]);
  });

  it("sin secciones publicadas no afirma nada", () => {
    expect(etapasCerradasDe({ tipo: "supervision", secciones_cerradas: undefined })).toBeNull();
  });
});
