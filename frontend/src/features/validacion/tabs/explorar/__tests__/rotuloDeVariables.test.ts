// X8: la cabecera de Explorar y el panel de la lista nombran la misma cifra con la misma palabra.
import { describe, expect, it } from "vitest";
import { rotuloDeVariables, tituloDeLaLista } from "../rotuloDeVariables";

describe("rotuloDeVariables", () => {
  it("concuerda con la cifra", () => {
    expect(rotuloDeVariables(1)).toBe("variable");
    expect(rotuloDeVariables(63)).toBe("variables");
    expect(rotuloDeVariables(0)).toBe("variables");
    expect(rotuloDeVariables(null)).toBe("variables");
  });
});

describe("tituloDeLaLista", () => {
  it("dice variables, la misma palabra que la cabecera", () => {
    expect(tituloDeLaLista(null)).toBe("Variables");
    expect(tituloDeLaLista(null).toLowerCase()).toBe(rotuloDeVariables(63));
  });

  it("con un grupo repetido nombra el grupo", () => {
    expect(tituloDeLaLista("Hijo 2")).toBe("Variables de Hijo 2");
  });
});
