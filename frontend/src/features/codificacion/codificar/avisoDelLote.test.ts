import { describe, expect, it } from "vitest";
import type { RespuestaUnica } from "../../../api/codificacion";
import { avisoDelLote } from "./avisoDelLote";

function r(clave: string, frecuencia: number): RespuestaUnica {
  return { texto_normalizado: clave, texto: clave, variantes: 1, frecuencia, uuids: [] };
}

describe("avisoDelLote", () => {
  const respuestas = [r("blandas y liderazgo", 15), r("talleres de blandas", 4), r("una vez", 1)];

  it("un texto repetido cuenta sus veces, como la cabecera", () => {
    // Demo del 16-12: decía "1 respuesta" por un texto que se repite 15 veces.
    expect(avisoDelLote(["blandas y liderazgo"], respuestas)).toBe("15 respuestas");
  });

  it("varios textos dicen las respuestas y cuántos textos son", () => {
    expect(avisoDelLote(["blandas y liderazgo", "talleres de blandas"], respuestas)).toBe("19 respuestas (2 textos)");
  });

  it("sin repeticiones no repite la cuenta", () => {
    expect(avisoDelLote(["una vez"], respuestas)).toBe("1 respuesta");
  });
});
