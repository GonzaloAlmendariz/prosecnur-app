import { describe, expect, it } from "vitest";
import { causaSinArea, nivelDePartida, nivelPorOpciones, nombreDeLugar, nombreDelArea, sugeridasQueSonSuCodigo, normalizarGeo, normalizarSugeridas, resumenDeOpcionesSinArea, sugeridasPorUsar, ubigeoValido, vistaDelEstudio } from "./geo";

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

  it("el nivel de partida es el que reconocen los nombres de las opciones; sin él, por su número", () => {
    const opciones = Array.from({ length: 11 }, (_, i) => ({ codigo: String(i), etiqueta: `R${i}` }));
    expect(nivelDePartida({ opciones, territorial: { nivel: "departamento", coinciden: 11, opciones: 11 } })).toBe("departamento");
    expect(nivelDePartida({ opciones })).toBe("distrito");
    expect(nivelDePartida({ opciones, territorial: null })).toBe("distrito");
  });

  it("la falta de código se dice en llano y el área toma el rótulo de la opción si es el mismo lugar", () => {
    expect(causaSinArea("sin_ubigeo")).toBe("Falta el código de ubigeo de esta opción");
    expect(nombreDelArea("APURIMAC", "Apurímac")).toBe("Apurímac");
    expect(nombreDelArea("JUNIN", " Junín ")).toBe("Junín");
    expect(nombreDelArea("LIMA", "Lima Metropolitana")).toBe("Lima");
    expect(nombreDelArea("SAN JUAN DE LURIGANCHO", null)).toBe("San Juan de Lurigancho");
    expect(sugeridasQueSonSuCodigo([{ codigo: "04", ubigeo: "04", nombre: "AREQUIPA" }, { codigo: "1", ubigeo: "01", nombre: "AMAZONAS" }])).toEqual([{ codigo: "04", ubigeo: "04", nombre: "AREQUIPA" }]);
  });

  it("el nombre de la cartografía se escribe como un lugar, no en mayúsculas", () => {
    expect(nombreDeLugar("LIMA")).toBe("Lima");
    expect(nombreDeLugar("SAN JUAN DE LURIGANCHO")).toBe("San Juan de Lurigancho");
    expect(nombreDeLugar("ÁNCASH")).toBe("Áncash");
    expect(nombreDeLugar("La Molina")).toBe("La Molina");
  });
});

describe("opciones sin área y códigos sugeridos", () => {
  it("el aviso nombra las que faltan, con su número y sin decir ninguna", () => {
    expect(resumenDeOpcionesSinArea(["En el extranjero"])).toBe("1 opción sin área: En el extranjero");
    expect(resumenDeOpcionesSinArea(["Ate", "Comas"])).toBe("2 opciones sin área: Ate y Comas");
    expect(resumenDeOpcionesSinArea(["A", "B", "C", "D"])).toBe("4 opciones sin área: A, B, C y D");
    expect(resumenDeOpcionesSinArea(["A", "B", "C", "D", "E", "F"])).toBe("6 opciones sin área: A, B, C y 3 más");
    expect(resumenDeOpcionesSinArea([])).toBeNull();
  });
  it("lee las propuestas del motor y descarta las que no traen código y ubigeo", () => {
    expect(normalizarSugeridas([{ codigo: "15", ubigeo: "15", nombre: "LIMA" }, { codigo: "x" }, "basura"])).toEqual([{ codigo: "15", ubigeo: "15", nombre: "LIMA" }]);
    expect(normalizarSugeridas(undefined)).toEqual([]);
    const g = normalizarGeo({ nivel: "departamento", areas: [], avisos: [], territorio: { variable: "v", nivel: "departamento", emparejadas: [], sin_area: [], sugeridas: [{ codigo: "1", ubigeo: "01", nombre: "AMAZONAS" }] } });
    expect(g.territorio?.sugeridas).toEqual([{ codigo: "1", ubigeo: "01", nombre: "AMAZONAS" }]);
  });
  it("solo se proponen las opciones que no tienen código, y con el nivel que pide el código", () => {
    const s = [{ codigo: "1", ubigeo: "01", nombre: "AMAZONAS" }, { codigo: "15", ubigeo: "15", nombre: "LIMA" }, { codigo: "9", ubigeo: "150101", nombre: "LIMA" }, { codigo: "16", ubigeo: "1501", nombre: "LIMA METROPOLITANA" }];
    const ambitos = [{ codigo: "1", ubigeo: "01" }];
    // Por departamento vale también la provincia (Lima Metropolitana, 1501), que el mapa recorta; un distrito, no.
    expect(sugeridasPorUsar(s, ambitos, "departamento")).toEqual([{ codigo: "15", ubigeo: "15", nombre: "LIMA" }, { codigo: "16", ubigeo: "1501", nombre: "LIMA METROPOLITANA" }]);
  });
});
