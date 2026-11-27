/**
 * Zonas del territorio (`zonas.ts`): la declaración, las cifras de un mapa y lo que el bloque dibuja con ellas.
 * Los datos son inventados: tres zonas sobre seis áreas.
 */
import { describe, expect, it } from "vitest";
import { ESPACIO_PORCENTAJE as E } from "./formato";
import { areasPorAsignar, asignarArea, conCodigosDeArea, conPregunta, conZonaNueva, zonasDesdeTexto, zonasVacias, colorDeZona, COLOR_FUERA_DE_ZONA, filasDeZonas, leyendaDeZonas, normGeoDeZonas, normZonasDelResultado, normZonasDelTerritorio, zonaDeCadaArea, ZONAS_MAXIMAS } from "./zonas";

const declaradas = {
  nivel: "distrito",
  preguntas: [{ variable: "distrito", ambitos: [{ codigo: "1", ubigeo: "150101" }, { codigo: "2", ubigeo: "150103" }] }],
  grupos: [
    { id: "centro", etiqueta: "Centro", areas: ["150101"] },
    { id: "este", etiqueta: "Este", areas: ["150103", "150132"] },
  ],
};

const resultado = {
  nivel: "distrito",
  base: 400,
  grupos: [
    { id: "centro", etiqueta: "Centro", valor: 0.44, n: 176, estado: "publicable" },
    { id: "este", etiqueta: "Este", valor: 0.065, n: 26, estado: "publicable" },
  ],
  avisos: [],
};

describe("declaración de zonas", () => {
  it("se lee con sus preguntas y sus zonas; sin declarar es null", () => {
    expect(normZonasDelTerritorio(undefined)).toBeNull();
    expect(normZonasDelTerritorio({})).toBeNull();
    const z = normZonasDelTerritorio(declaradas);
    expect(z?.grupos.map((g) => g.id)).toEqual(["centro", "este"]);
    expect(z?.preguntas[0].ambitos).toHaveLength(2);
  });

  it("un área en dos zonas, un ubigeo corto o un campo ajeno fallan", () => {
    expect(() => normZonasDelTerritorio({ ...declaradas, grupos: [declaradas.grupos[0], { id: "otra", etiqueta: "Otra", areas: ["150101"] }] })).toThrow(/dos zonas/);
    expect(() => normZonasDelTerritorio({ ...declaradas, grupos: [{ id: "centro", etiqueta: "Centro", areas: ["1501"] }] })).toThrow();
    expect(() => normZonasDelTerritorio({ ...declaradas, color: "rojo" })).toThrow(/no se conoce/);
  });

  it("asignar un área la saca de su zona anterior: cada área va a una sola", () => {
    const z = normZonasDelTerritorio(declaradas)!;
    const movida = asignarArea(z, "150103", "centro");
    expect(movida.grupos.find((g) => g.id === "centro")?.areas).toEqual(["150101", "150103"]);
    expect(movida.grupos.find((g) => g.id === "este")?.areas).toEqual(["150132"]);
    expect(asignarArea(z, "150103", null).grupos.find((g) => g.id === "este")?.areas).toEqual(["150132"]);
  });
});

describe("colores por zona", () => {
  it("cada zona toma el tono de su lugar y fuera de las zonas va el gris neutro", () => {
    expect(colorDeZona(0)).toBe("var(--pulso-tablero-cat-1)");
    expect(colorDeZona(5)).toBe("var(--pulso-tablero-cat-6)");
    expect(colorDeZona(ZONAS_MAXIMAS)).toBe(COLOR_FUERA_DE_ZONA);
    expect(colorDeZona(-1)).toBe(COLOR_FUERA_DE_ZONA);
    expect(COLOR_FUERA_DE_ZONA).toBe("var(--pulso-tablero-cat-residual)");
  });

  it("cada área se pinta por la zona de su ubigeo; la que no tiene zona queda sin color", () => {
    const geo = normGeoDeZonas({
      nivel: "distrito",
      vista: [-77.2, -12.3, -76.8, -11.9],
      grupos: [{ id: "centro", etiqueta: "Centro" }, { id: "este", etiqueta: "Este" }],
      areas: [
        { ubigeo: "150101", nombre: "LIMA", estudio: true, zona: "centro", contorno: "limite", centro: [-77, -12], anillos: [[-77, -12, -77, -12.1, -76.9, -12.1, -77, -12]] },
        { ubigeo: "150103", nombre: "ATE", estudio: true, zona: "este", contorno: "limite", centro: [-76.9, -12], anillos: [[-77, -12, -77, -12.1, -76.9, -12.1, -77, -12]] },
        { ubigeo: "150117", nombre: "LOS OLIVOS", estudio: false, zona: null, contorno: "limite", centro: [-77, -11.9], anillos: [[-77, -12, -77, -12.1, -76.9, -12.1, -77, -12]] },
      ],
    })!;
    const zonas = zonaDeCadaArea(geo);
    expect(zonas.get("150101")).toBe(0);
    expect(zonas.get("150103")).toBe(1);
    expect(zonas.has("150117")).toBe(false);
  });
});

describe("filas de las zonas", () => {
  it("el texto junta conteo y porcentaje y la barra lleva solo el porcentaje", () => {
    const filas = filasDeZonas(normZonasDelResultado(resultado)!, 0);
    expect(filas.map((f) => f.texto)).toEqual([`176 (44${E}%)`, `26 (7${E}%)`]);
    expect(filas[0].color).toBe("var(--pulso-tablero-cat-1)");
    expect(filas[1].color).toBe("var(--pulso-tablero-cat-2)");
    // La barra más larga llena la fila y las demás guardan su proporción con ella.
    expect(filas[0].ancho).toBeCloseTo(100, 5);
    expect(filas[1].ancho).toBeCloseTo((6.5 / 44) * 100, 5);
    expect(filas[0].porcentaje).toBe(`44${E}%`);
  });

  it("sin conteo publicado la fila dice solo el porcentaje; una zona suprimida no lleva cifra ni barra", () => {
    const z = normZonasDelResultado({ ...resultado, grupos: [{ id: "centro", etiqueta: "Centro", valor: 0.44, n: null, estado: "publicable" }, { id: "este", etiqueta: "Este", valor: null, n: null, estado: "suprimida" }] })!;
    const filas = filasDeZonas(z, 1);
    expect(filas[0].texto).toBe(`44.0${E}%`);
    expect(filas[1].texto).toBe("Sin cifra");
    expect(filas[1].ancho).toBe(0);
  });

  it("los casos fuera de las zonas van en una fila gris solo cuando los hay", () => {
    expect(filasDeZonas(normZonasDelResultado(resultado)!, 0).some((f) => f.fuera)).toBe(false);
    const con = normZonasDelResultado({ ...resultado, sin_zona: { valor: 0.02, n: 8, estado: "publicable" } })!;
    const fila = filasDeZonas(con, 0).at(-1)!;
    expect(fila.fuera).toBe(true);
    expect(fila.color).toBe(COLOR_FUERA_DE_ZONA);
    expect(fila.texto).toBe(`8 (2${E}%)`);
  });
});

describe("leyenda", () => {
  it("nombra las zonas y nunca las áreas de fuera", () => {
    const leyenda = leyendaDeZonas(normZonasDelResultado({ ...resultado, sin_zona: { valor: 0.02, n: 8, estado: "publicable" } })!);
    expect(leyenda.map((l) => l.etiqueta)).toEqual(["Centro", "Este"]);
    expect(leyenda.map((l) => l.etiqueta).join(" ")).not.toMatch(/fuera|sin zona/i);
  });
});

describe("edición de la declaración", () => {
  const rotulo = (_v: string, c: string) => ({ "1": "Lima", "2": "Ate", "3": "San Juan de Lurigancho" })[c] ?? c;
  const base = normZonasDelTerritorio({
    nivel: "distrito",
    preguntas: [{ variable: "distrito", ambitos: [{ codigo: "1", ubigeo: "150101" }, { codigo: "2", ubigeo: "150103" }, { codigo: "3", ubigeo: "150132" }] }],
    grupos: [],
  })!;

  it("las zonas pegadas como texto se guardan por ubigeo y lo que no se encuentra se devuelve", () => {
    const r = zonasDesdeTexto(base, "Centro | lima\nEste | ATE, san juan de lurigancho, Chosica\nsin barra", rotulo);
    expect(r.zonas.grupos.map((g) => [g.etiqueta, g.areas])).toEqual([["Centro", ["150101"]], ["Este", ["150103", "150132"]]]);
    expect(r.sinArea).toEqual(["Chosica"]);
    expect(r.lineasMalas).toEqual(["sin barra"]);
  });

  it("un área repetida en dos líneas queda en la primera y se avisa", () => {
    const r = zonasDesdeTexto(base, "A | Lima\nB | Lima, Ate", rotulo);
    expect(r.zonas.grupos[1].areas).toEqual(["150103"]);
    expect(r.sinArea).toEqual(["Lima"]);
  });

  it("quitar una pregunta saca de las zonas las áreas que solo ella nombraba", () => {
    const con = asignarArea(conZonaNueva(base)!, "150101", "zona-1");
    expect(conPregunta(con, "distrito", false).grupos[0].areas).toEqual([]);
    expect(areasPorAsignar(con, rotulo).find((a) => a.ubigeo === "150101")?.zona).toBe("zona-1");
  });

  it("los códigos sugeridos solo entran en las opciones que no tienen uno", () => {
    const vacia = conPregunta(zonasVacias("distrito"), "distrito", true);
    const con = conCodigosDeArea(vacia, [{ variable: "distrito", codigo: "1", ubigeo: "150101" }, { variable: "otra", codigo: "1", ubigeo: "070101" }]);
    expect(con.preguntas[0].ambitos).toEqual([{ codigo: "1", ubigeo: "150101" }]);
    expect(conCodigosDeArea(con, [{ variable: "distrito", codigo: "1", ubigeo: "150199" }]).preguntas[0].ambitos).toEqual([{ codigo: "1", ubigeo: "150101" }]);
  });
});
