/**
 * La respuesta del papel territorial: una hoja por UMP trae cuántas UMP y páginas salieron; el LEEME de
 * impresión es de toda la campaña y no las trae. El normalizador no inventa un cero donde no hay dato.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const red = vi.hoisted(() => ({ cuerpo: {} as unknown, pedido: null as null | { url: string; body: unknown } }));

vi.mock("./core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./core")>()),
  headers: (extra?: Record<string, string>) => ({ ...(extra ?? {}) }),
  apiFetch: async (url: string, init?: RequestInit) => {
    red.pedido = { url, body: typeof init?.body === "string" ? JSON.parse(init.body) : null };
    return new Response(JSON.stringify(red.cuerpo), { status: 200, headers: { "Content-Type": "application/json" } });
  },
}));

const {
  apiMaterialTerritorialPapel,
  apiMaterialTerritorialGuardarSupervisores,
  apiMaterialTerritorialGuardarFormatos,
  normalizarAsignacionTerritorial,
  normalizarFormatosTerritoriales,
} = await import("./materialTerritorial");

beforeEach(() => {
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  red.pedido = null;
});
afterEach(() => { vi.unstubAllGlobals(); });

describe("apiMaterialTerritorialPapel", () => {
  it("leeme: pide la pieza sin unidad ni alcance y acepta la respuesta sin umps ni páginas", async () => {
    red.cuerpo = { ok: [true], file_id: ["l1"], filename: ["UNSA_LEEME_de_impresion_01_12_26.md"], size: [412], pieza: ["leeme"],
                   modulo: ["Material de campo"], rotulo: ["LEEME de impresión"], guardado_en: [null], aviso_guardado: [null] };
    const r = await apiMaterialTerritorialPapel("territorial.principal", "leeme");
    expect(red.pedido?.body).toEqual({ id: "territorial.principal", pieza: "leeme" });
    expect(r).toMatchObject({ file_id: "l1", filename: "UNSA_LEEME_de_impresion_01_12_26.md", size: 412, rotulo: "LEEME de impresión" });
    expect(r.umps).toBeNull();
    expect(r.paginas).toBeNull();
  });

  it("ruteo: conserva las UMP y las páginas que salieron", async () => {
    red.cuerpo = { ok: true, file_id: "r1", filename: "Hoja.pdf", umps: [12], paginas: [24] };
    const r = await apiMaterialTerritorialPapel("territorial.principal", "ruteo", { alcance: "titulares" });
    expect(r).toMatchObject({ umps: 12, paginas: 24 });
  });
});

describe("etapa 10: la hoja de conteo elige la dimensión de las columnas", () => {
  it("conteo con dim_columnas manda exactamente id, pieza, unidad y dim_columnas", async () => {
    red.cuerpo = { ok: true, file_id: "c1", filename: "Conteo.pdf", umps: [1], paginas: [1] };
    await apiMaterialTerritorialPapel("territorial.principal", "conteo", { unidad: "Z01", dim_columnas: "edad" });
    expect(red.pedido?.body).toEqual({ id: "territorial.principal", pieza: "conteo", unidad: "Z01", dim_columnas: "edad" });
  });
});

describe("etapa 9: supervisores de mesa y de campo", () => {
  it("el PUT de supervisores no lleva asignacion: así el backend conserva la guardada", async () => {
    red.cuerpo = { campaign_id: "territorial.principal", asignacion_revision: 4, supervisores: { mesa: "Ana", campo: { "150132": "Luis" } } };
    const a = await apiMaterialTerritorialGuardarSupervisores("territorial.principal", { mesa: "Ana", campo: { "150132": "Luis" } }, 3);
    expect(red.pedido?.url).toBe("/api/recopiladores/campaigns/territorial/asignacion");
    expect(red.pedido?.body).toEqual({ id: "territorial.principal", supervisores: { mesa: "Ana", campo: { "150132": "Luis" } }, expected_revision: 3 });
    expect(Object.keys(red.pedido?.body as object)).not.toContain("asignacion");
    expect(a.revision).toBe(4);
    expect(a.supervisores).toEqual({ mesa: "Ana", campo: { "150132": "Luis" } });
  });

  it("lee los ámbitos, el campo vacío como objeto y el supervisor de cada fila", () => {
    const a = normalizarAsignacionTerritorial({
      equipo: [{ codigo: "P1", nombre: "Uno" }],
      asignacion: [{ id_manzana: "m1", role: "titular", codigo: "P1", ambito_supervision: ["150132"], supervisor_campo: ["Luis"] }],
      supervisores: { mesa: [""], campo: [] },
      ambitos_supervision: [
        { clave: ["150132"], rotulo: ["San Juan de Lurigancho"], tipo: ["distrito"], unidades: [12], supervisor: ["Luis"] },
        { clave: ["150132"], rotulo: ["repetido"], tipo: ["distrito"], unidades: [1] },
        { rotulo: ["sin clave"] },
      ],
      supervisores_fuera_de_la_muestra: ["150101"],
    });
    expect(a.supervisores).toEqual({ mesa: "", campo: {} });
    expect(a.ambitos_supervision).toEqual([{ clave: "150132", rotulo: "San Juan de Lurigancho", tipo: "distrito", unidades: 12, supervisor: "Luis" }]);
    expect(a.asignacion[0]).toMatchObject({ ambito_supervision: "150132", supervisor_campo: "Luis" });
    expect(a.supervisores_fuera_de_la_muestra).toEqual(["150101"]);
  });

  it("una respuesta vieja sin supervisores se lee vacía, sin inventar", () => {
    const a = normalizarAsignacionTerritorial({ equipo: [], asignacion: [] });
    expect(a.supervisores).toEqual({ mesa: "", campo: {} });
    expect(a.ambitos_supervision).toEqual([]);
    expect(a.supervisores_fuera_de_la_muestra).toEqual([]);
  });
});

describe("etapa 10: códigos de resultado con Tipo, Se usa y propios", () => {
  it("lee la tabla con su tipo y su uso; un fijo siempre se usa", () => {
    const f = normalizarFormatosTerritoriales({
      tabla: [
        { codigo: ["1"], rotulo: ["No quiso participar"], grupo: ["no_aplicada"], editable: [true], tipo: ["fijo"], se_usa: [false] },
        { codigo: ["2"], rotulo: ["Vivienda desocupada"], grupo: ["no_aplicada"], editable: [true], tipo: ["editable"], se_usa: [false] },
        { codigo: ["12"], rotulo: ["Perro bravo"], grupo: ["no_aplicada"], editable: [true], tipo: ["propio"], se_usa: [true] },
      ],
      en_uso: { "2": [false], "3": [true] },
      propios: [{ codigo: ["12"], rotulo: ["Perro bravo"] }],
      propio_min: [10], propio_max: [98], rotulo_max: [60],
    });
    expect(f.tabla.map((c) => [c.codigo, c.tipo, c.se_usa])).toEqual([["1", "fijo", true], ["2", "editable", false], ["12", "propio", true]]);
    expect(f.en_uso).toEqual({ "2": false, "3": true });
    expect(f.propios).toEqual([{ codigo: "12", rotulo: "Perro bravo" }]);
    expect([f.propio_min, f.propio_max, f.rotulo_max]).toEqual([10, 98, 60]);
  });

  it("sin la tabla (backend anterior) los topes tienen su valor del motor", () => {
    const f = normalizarFormatosTerritoriales({});
    expect(f.tabla).toEqual([]);
    expect([f.propio_min, f.propio_max, f.rotulo_max]).toEqual([10, 98, 60]);
  });

  it("el PUT lleva en_uso y la lista entera de propios", async () => {
    red.cuerpo = { revision: 2 };
    await apiMaterialTerritorialGuardarFormatos(
      "territorial.principal",
      { en_uso: { "2": true, "3": false, "5": true, "99": false }, propios: [{ codigo: "10", rotulo: "Perro bravo" }] },
      1,
    );
    expect(red.pedido?.body).toEqual({
      id: "territorial.principal",
      en_uso: { "2": true, "3": false, "5": true, "99": false },
      propios: [{ codigo: "10", rotulo: "Perro bravo" }],
      expected_revision: 1,
    });
  });
});
