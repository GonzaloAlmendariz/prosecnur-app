import { describe, expect, it } from "vitest";
import { causaSinArea, normalizarGeo, ubigeoValido } from "./geo";

describe("mapa del tablero", () => {
  it("sin nivel la respuesta no se lee", () => {
    expect(() => normalizarGeo({})).toThrow();
  });

  it("descarta anillos cortos y motivos desconocidos van como otro", () => {
    const g = normalizarGeo({
      nivel: "provincia",
      areas: [{ ubigeo: "1501", nombre: "LIMA", estudio: true, codigo: "1", anillos: [[1, 2, 3, 4], [1, 2, 3, 4, 5, 6]], centro: [1] }],
      territorio: { variable: "p", nivel: "provincia", emparejadas: [], sin_area: [{ codigo: "9", motivo: "raro" }] },
    });
    expect(g.areas[0].anillos).toHaveLength(1);
    expect(g.areas[0].centro).toBeNull();
    expect(g.territorio?.sin_area[0].motivo).toBe("otro");
  });

  it("el código de área se valida por los dígitos de su nivel", () => {
    expect(ubigeoValido("150103", "distrito")).toBe(true);
    expect(ubigeoValido("1501", "distrito")).toBe(false);
    expect(ubigeoValido("15", "departamento")).toBe(true);
    expect(causaSinArea("sin_poligono")).toBe("El área no tiene contorno en la cartografía");
  });
});
