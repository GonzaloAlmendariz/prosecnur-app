import { describe, expect, it } from "vitest";

import { subtituloDeLaHoja } from "./DialogoHojaUmp";

describe("subtituloDeLaHoja", () => {
  it("separa con comas, nombra el distrito con su forma propia y no abrevia viviendas", () => {
    expect(subtituloDeLaHoja({ distrito: "SAN JUAN DE LURIGANCHO", zona: "04400", manzana: "016A", viviendas: 13 }, "no alcanza"))
      .toBe("San Juan de Lurigancho, zona 04400, manzana 016A, 13 viviendas, no alcanza");
    expect(subtituloDeLaHoja({ distrito: "ATE", zona: "", manzana: "", viviendas: 1 }, null)).toBe("Ate, 1 vivienda");
  });

  it("no usa el punto medio como separador", () => {
    expect(subtituloDeLaHoja({ distrito: "ATE", zona: "1", manzana: "2", viviendas: 3 }, null)).not.toContain("·");
  });
});
