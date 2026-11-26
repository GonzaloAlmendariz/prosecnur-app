import { describe, expect, it } from "vitest";
import { tituloCompletoDelBloque, tituloDelBloque } from "./BloqueMarco";
import { bloqueDePrueba } from "./pruebaDeBloques";

const ENUNCIADO = "¿En qué distrito vive actualmente?";

describe("título de un bloque guardado sin título propio", () => {
  it("de una sola pregunta toma el enunciado que el bloque guardó, nunca el nombre interno", () => {
    const b = bloqueDePrueba("tabla", { variables: ["M5_district"] }, { enunciados: { M5_district: ENUNCIADO } });
    expect(tituloDelBloque(b, {})).toBe(ENUNCIADO);
  });

  it("el rótulo del documento manda y deja el enunciado como texto completo", () => {
    const b = bloqueDePrueba("tabla", { variables: ["M5_district"] }, { enunciados: { M5_district: ENUNCIADO } });
    expect(tituloCompletoDelBloque(b, { M5_district: "Distrito" })).toEqual({ titulo: "Distrito", completo: ENUNCIADO });
  });

  it("sin rótulo ni enunciado guardado, el título es el nombre del tipo de bloque", () => {
    expect(tituloDelBloque(bloqueDePrueba("tabla", { variables: ["M5_district"] }), {})).toBe("Tabla");
    expect(tituloDelBloque(bloqueDePrueba("barras", { variables: ["M5_district"] }), {})).toBe("Barras");
    expect(tituloDelBloque(bloqueDePrueba("tabla", { variables: ["M5_district"] }), {})).not.toContain("M5_district");
  });

  it("el título que escribió el analista no cambia", () => {
    const b = bloqueDePrueba("tabla", { variables: ["M5_district"] }, { titulo: "Residencia" });
    expect(tituloDelBloque(b, {})).toBe("Residencia");
  });

  it("un título propio de más de seis palabras se respeta aunque la pregunta tenga rótulo corto", () => {
    const propio = "Residencia actual de las personas encuestadas en el último año";
    const b = bloqueDePrueba("tabla", { variables: ["M5_district"] }, { titulo: propio, enunciados: { M5_district: ENUNCIADO } });
    expect(tituloCompletoDelBloque(b, { M5_district: "Distrito" })).toEqual({ titulo: propio, completo: null });
  });

  it("un bloque anterior que no guardó su enunciado conserva la regla de siempre: su título largo cede al rótulo corto", () => {
    const b = bloqueDePrueba("tabla", { variables: ["M5_district"] }, { titulo: ENUNCIADO });
    expect(tituloCompletoDelBloque(b, { M5_district: "Distrito" })).toEqual({ titulo: "Distrito", completo: ENUNCIADO });
  });

  it("el enunciado de partida sí cede al rótulo corto del documento", () => {
    const b = bloqueDePrueba("tabla", { variables: ["M5_district"] }, { titulo: ENUNCIADO, enunciados: { M5_district: ENUNCIADO } });
    expect(tituloCompletoDelBloque(b, { M5_district: "Distrito" })).toEqual({ titulo: "Distrito", completo: ENUNCIADO });
  });
});
