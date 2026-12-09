// Lista de centros poblados de la territorial por cuotas (checklist-distritos-rurales-fase1-2026-12-03, ítem 7).
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { normalizarUnidadesTerritoriales } from "../../../api/materialTerritorial";
import { CentrosPobladosDeCuota } from "./CentrosPobladosDeCuota";
import { CuotaPorUnidad } from "./CuotaPorUnidad";
import {
  centrosDeUnidad,
  coordenadasDelCentro,
  distritosDeCentros,
  encuestadoresDelCentro,
  fichasComunes,
  listaDeNombres,
  lugarDelCentro,
  numerosDeFichas,
  resumenDeCentros,
} from "./modeloCentrosPoblados";

const centro = (codigo: string, nombre: string, censo: Record<string, unknown> | null, sin: string | null = null) => ({
  codigo, nombre, sede: "cusco", sede_nombre: "Cusco", area_id: "periurbano", area_nombre: "Periurbano",
  estrato_rotulo: "Periurbano", tope_por_punto: 10, fichas: ["F003", "F004"], encuestas_fichas: 16, censo, sin_censo: sin,
});

const SAN_JERONIMO = { ubigeo: "080104", departamento: "CUSCO", provincia: "CUSCO", distrito: "SAN JERONIMO" };

const UNIDADES = normalizarUnidadesTerritoriales({
  campaign_id: "territorial.principal", fase: "field", kind: "cuotas", declarado: true, n_entrevistas: 32,
  dimensiones: [{ clave: "sexo", etiqueta: "Sexo", tipo: "sexo", niveles: [{ codigo: "hombre", etiqueta: "Hombre" }, { codigo: "mujer", etiqueta: "Mujer" }] }],
  unidades_cuota: [{ unit_id: "cusco", tipo_unidad: "sede", role: "zona", label: "Cusco", n: 32, cuotas: [{ celda: { sexo: "hombre" }, rotulo: "Hombre", n: 16 }, { celda: { sexo: "mujer" }, rotulo: "Mujer", n: 16 }] }],
  units: [
    { unit_id: "F003", role: "ficha", ump: 3, label: "Ficha 3", n: 8, sede: "cusco", zona_o_area: "periurbano", zona_o_area_nombre: "Periurbano", area_asignada: [{ codigo: "0801040002", nombre: "Saucocalle" }], tope_por_punto: 10, cuotas: [{ celda: { sexo: "hombre" }, rotulo: "Hombre", n: 4 }] },
    { unit_id: "F004", role: "ficha", ump: 4, label: "Ficha 4", n: 8, sede: "cusco", zona_o_area: "periurbano", zona_o_area_nombre: "Periurbano", area_asignada: [{ codigo: "0801040002", nombre: "Saucocalle" }], tope_por_punto: 10, cuotas: [{ celda: { sexo: "mujer" }, rotulo: "Mujer", n: 4 }] },
  ],
  centros_poblados: [
    centro("0801040002", "Saucocalle", { ...SAN_JERONIMO, nombre: "SAUCOCALLE", area: "rural", lat: -13.5098, lon: -71.8521, lat_txt: "-13.509822", lon_txt: "-71.852068" }),
    centro("cp99", "Anexo propio", null, "codigo_propio"),
    centro("0801049999", "Código que no existe", null, "no_figura"),
    // Sin coordenadas no hay ubicación, aunque traiga el distrito.
    centro("0801040003", "Huaccoto", { ...SAN_JERONIMO, area: "rural", lat: null, lon: -71.85 }, null),
    { nombre: "Sin código" },
  ],
});

describe("normalizador de centros poblados", () => {
  it("descarta el centro sin código y no ubica en (0, 0) el que no trae coordenadas", () => {
    const cps = UNIDADES.centros_poblados;
    expect(cps.map((c) => c.codigo)).toEqual(["0801040002", "cp99", "0801049999", "0801040003"]);
    expect(cps[0].censo?.lat).toBeCloseTo(-13.509822, 6);
    expect(cps[3].censo).toBeNull();
    expect(cps[3].sin_censo).toBe("no_figura");
  });

  it("un envío por UMP no trae centros poblados", () => {
    expect(normalizarUnidadesTerritoriales({ kind: "ump", centros_poblados: [centro("x", "x", null)] }).centros_poblados).toEqual([]);
  });
});

describe("modelo de la lista", () => {
  const cps = UNIDADES.centros_poblados;
  it("cada centro dice dónde queda o por qué no", () => {
    expect(lugarDelCentro(cps[0])).toBe("San Jerónimo, rural");
    expect(lugarDelCentro(cps[1])).toBe("Código propio del estudio, sin ubicación del censo");
    expect(lugarDelCentro(cps[2])).toBe("El código no figura en el Censo 2017");
    expect(coordenadasDelCentro(cps[0])).toBe("-13.50982, -71.85207");
    expect(coordenadasDelCentro(cps[1])).toBe("");
  });

  it("resume cuántos son y el tope común; con topes distintos no inventa uno", () => {
    expect(resumenDeCentros(cps)).toBe("4 centros poblados, hasta 10 encuestas en cada uno");
    expect(resumenDeCentros([{ tope_por_punto: 1 }])).toBe("1 centro poblado, hasta 1 encuesta en cada uno");
    expect(resumenDeCentros([{ tope_por_punto: 10 }, { tope_por_punto: 5 }])).toBe("2 centros poblados");
  });

  it("los centros son de la sede, no de una zona; el encuestador sale de sus fichas sin repetir", () => {
    expect(centrosDeUnidad(cps, { tipo_unidad: "sede", id_zona: "cusco" })).toHaveLength(4);
    expect(centrosDeUnidad(cps, { tipo_unidad: "sede", id_zona: "lima" })).toHaveLength(0);
    expect(centrosDeUnidad(cps, { tipo_unidad: "zona", id_zona: "cusco" })).toHaveLength(0);
    const quien = (f: string) => (f === "F003" ? ["Ana (P844)"] : ["Ana (P844)", "Luis (P930)"]);
    expect(encuestadoresDelCentro(cps[0], quien)).toEqual(["Ana (P844)", "Luis (P930)"]);
    expect(distritosDeCentros(cps)).toEqual([{ ubigeo: "080104", nombre: "San Jerónimo" }]);
  });
});

describe("fichas y encuestadores de la lista", () => {
  it("numera las fichas con tramos", () => {
    expect(numerosDeFichas(["F045", "F046", "F047", "F048"])).toBe("45 a 48");
    expect(numerosDeFichas(["F003", "F004"])).toBe("3 y 4");
    expect(numerosDeFichas(["F001", "F003", "F004", "F005", "F009"])).toBe("1, 3 a 5 y 9");
  });

  it("dice las fichas una vez si todos los centros las comparten; si no, por fila", () => {
    expect(fichasComunes([{ fichas: ["F2", "F1"] }, { fichas: ["F1", "F2"] }])).toEqual(["F2", "F1"]);
    expect(fichasComunes([{ fichas: ["F1"] }, { fichas: ["F2"] }])).toBeNull();
  });

  it("une los nombres con y, o con e ante un nombre que suena i", () => {
    expect(listaDeNombres(["Ana", "Luis"])).toBe("Ana y Luis");
    expect(listaDeNombres(["Ana", "Luis", "Iván"])).toBe("Ana, Luis e Iván");
    expect(listaDeNombres(["Ana"])).toBe("Ana");
  });
});

describe("CentrosPobladosDeCuota", () => {
  it("lista cada centro con su ubicación, sus fichas, su encuestador y el salto al mapa de Hojas de ruta", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CentrosPobladosDeCuota centros={UNIDADES.centros_poblados} quienDe={(f) => (f === "F003" ? ["Ana (P844)"] : [])} />
      </MemoryRouter>,
    );
    for (const t of ["Centros poblados de Periurbano", "4 centros poblados, hasta 10 encuestas en cada uno", "Saucocalle",
      "San Jerónimo", "Rural", "-13.50982, -71.85207", "Los llevan las fichas 3 y 4", "con Ana (P844)", "Abrir el mapa en Hojas de ruta",
      "Código propio, sin ubicación", "No figura en el Censo 2017"]) {
      expect(html).toContain(t);
    }
    expect(html).toContain('data-qa-geometry-group="material-campo/territorial/centros-poblados"');
    // Las mismas fichas para todos: sin columnas de fichas ni de encuestador.
    expect(html).not.toContain(">Encuestador<");
  });

  it("con fichas distintas por centro, cada fila dice las suyas y quién las lleva", () => {
    const [a, b] = UNIDADES.centros_poblados;
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CentrosPobladosDeCuota centros={[{ ...a, fichas: ["F003"] }, { ...b, fichas: [] }]} quienDe={() => []} />
      </MemoryRouter>,
    );
    for (const t of [">Fichas<", ">Encuestador<", "Sin encuestador", "Ninguna"]) expect(html).toContain(t);
  });

  it("sin centros no dibuja nada (la sede no tiene área)", () => {
    expect(renderToStaticMarkup(<MemoryRouter><CentrosPobladosDeCuota centros={[]} quienDe={null} /></MemoryRouter>)).toBe("");
  });

  it("aparece en el detalle de la sede; sin asignación leída no dice encuestador", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CuotaPorUnidad campaignId="territorial.principal" unidades={UNIDADES} foco={null} onFoco={() => {}} asignacion={null} />
      </MemoryRouter>,
    );
    expect(html).toContain("Centros poblados de Periurbano");
    expect(html).not.toContain("Sin encuestador");
  });
});
