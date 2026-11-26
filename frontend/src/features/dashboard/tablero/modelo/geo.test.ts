import { describe, expect, it } from "vitest";
import { causaSinArea, nivelPorOpciones, nombreDeLugar, normalizarGeo, ubigeoValido, vistaDelEstudio } from "./geo";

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

  it("el encuadre es la caja de las áreas del estudio con cifra, con margen; sin ellas, la vista del motor", () => {
    const g = normalizarGeo({
      nivel: "distrito",
      vista: [-78, -13, -76, -11],
      areas: [
        { ubigeo: "150135", nombre: "SMP", estudio: true, codigo: "smp", anillos: [[-77.1, -12, -77, -12, -77, -11.9, -77.1, -12]] },
        { ubigeo: "150132", nombre: "SJL", estudio: true, codigo: "sjl", anillos: [[-77, -12.1, -76.9, -12.1, -76.9, -12, -77, -12.1]] },
        { ubigeo: "150101", nombre: "LIMA", estudio: false, codigo: null, anillos: [[-78, -13, -76, -13, -76, -11, -78, -13]] },
      ],
    });
    const v = vistaDelEstudio(g, new Set(["150135", "150132"]), 0.1);
    expect(v?.map((x) => Number(x.toFixed(2)))).toEqual([-77.12, -12.12, -76.88, -11.88]);
    expect(vistaDelEstudio(g, new Set())).toEqual([-78, -13, -76, -11]);
  });
});

describe("territorio de una pregunta real (D8)", () => {
  it("el nivel se propone por el número de opciones", () => {
    expect(nivelPorOpciones(27)).toBe("departamento");
    expect(nivelPorOpciones(25)).toBe("departamento");
    expect(nivelPorOpciones(43)).toBe("distrito");
    expect(nivelPorOpciones(6)).toBe("distrito");
  });

  it("el nombre de la cartografía se escribe como un lugar, no en mayúsculas", () => {
    expect(nombreDeLugar("LIMA")).toBe("Lima");
    expect(nombreDeLugar("SAN JUAN DE LURIGANCHO")).toBe("San Juan de Lurigancho");
    expect(nombreDeLugar("ÁNCASH")).toBe("Áncash");
    expect(nombreDeLugar("La Molina")).toBe("La Molina");
  });
});
