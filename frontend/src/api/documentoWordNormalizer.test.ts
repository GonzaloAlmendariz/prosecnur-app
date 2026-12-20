import { describe, expect, it } from "vitest";
import { normalizeDocumentoWord } from "./graficosConfigNormalizer";

// Contrato con `.graficos_opciones_documento` (api/R/graficos_documento_word.R, frente F): lo de fábrica no se guarda.
describe("opciones de figura del Word (W1, W5)", () => {
  it("guarda solo el subtítulo encendido y la tabla elegida", () => {
    expect(normalizeDocumentoWord({ subtitulos: true, tablas_frecuencias: "junto" })).toEqual({ subtitulos: true, tablas_frecuencias: "junto" });
    expect(normalizeDocumentoWord({ subtitulos: false, tablas_frecuencias: "no" })).toEqual({});
    expect(normalizeDocumentoWord({ tablas_frecuencias: "otra" })).toEqual({});
  });
});
