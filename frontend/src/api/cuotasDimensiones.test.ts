import { describe, expect, it } from "vitest";

import { causaDelError, normalizarCuotaDeCelda, normalizarDeclaracionCuotas, normalizarVistaCuotas } from "./cuotasDimensiones";
import { ApiError } from "./core";

describe("normalizarDeclaracionCuotas", () => {
  it("sin dimensiones es null: el estudio sigue con sexo × rango de edad", () => {
    expect(normalizarDeclaracionCuotas(null)).toBeNull();
    expect(normalizarDeclaracionCuotas({})).toBeNull();
    expect(normalizarDeclaracionCuotas({ dimensiones: [] })).toBeNull();
    expect(normalizarDeclaracionCuotas([])).toBeNull();
  });

  it("lee la declaración tal como la serializa R: escalares sin arreglo, NA y objetos vacíos como []", () => {
    const d = normalizarDeclaracionCuotas({
      schema: "cuotas_dimensiones_v1",
      dimensiones: [
        { clave: "Sexo", etiqueta: "Sexo", tipo: "sexo", reparto: "igual", niveles: [] },
        { clave: "edad", tipo: "rango_edad", reparto: "censo", niveles: [{ codigo: "r1", etiqueta: "18 a 29", min: 18, max: 29 }, { codigo: "r2", etiqueta: "", min: 30, max: "NA" }] },
        { clave: "condicion", etiqueta: "Condición de estudio", tipo: "categorica", reparto: "proporciones", proporciones_por: { lima: { cursa: 0.6, no_cursa: "0.4" } }, aplica_en: { ciudades: "Lima" }, niveles: [{ codigo: "cursa", etiqueta: "Cursa" }, { codigo: "No Cursa", etiqueta: "No cursa" }] },
      ],
      filtro_edad: { min: 18, max: 25 },
      sedes: [{ id: "cusco", nombre: "Cusco", cuota_en: "sede", zonas: "080101", ambitos: [{ id: "periurbano", nombre: "Periurbano", tipo: "area", estrato: [], centros_poblados: [{ codigo: "0801010040", nombre: "Huasao" }], tope_por_punto: 10 }] }],
      fichas: { meta_por_celda: 2, dimensiones: ["sexo", "condicion"] },
    });
    expect(d).not.toBeNull();
    expect(d!.dimensiones[0]).toEqual({ clave: "sexo", etiqueta: "Sexo", tipo: "sexo", reparto: "igual", niveles: [{ codigo: "hombre", etiqueta: "Hombre" }, { codigo: "mujer", etiqueta: "Mujer" }] });
    expect(d!.dimensiones[1].etiqueta).toBe("Edad");
    expect(d!.dimensiones[1].niveles[1]).toEqual({ codigo: "r2", etiqueta: "30 a más", min: 30, max: null });
    expect(d!.dimensiones[2].proporciones_por).toEqual({ lima: { cursa: 0.6, no_cursa: 0.4 } });
    expect(d!.dimensiones[2].niveles[1].codigo).toBe("no_cursa");
    expect(d!.dimensiones[2].aplica_en).toEqual({ ciudades: ["lima"] });
    expect(d!.sedes![0].zonas).toEqual(["080101"]);
    expect(d!.sedes![0].ambitos![0]).toEqual({ id: "periurbano", nombre: "Periurbano", tipo: "area", estrato: {}, centros_poblados: [{ codigo: "0801010040", nombre: "Huasao" }], tope_por_punto: 10 });
    expect(d!.fichas).toEqual({ meta_por_celda: 2, dimensiones: ["sexo", "condicion"] });
  });

  it("sin reparto, sexo y edad siguen al censo y una categórica se reparte igual (como en R)", () => {
    const d = normalizarDeclaracionCuotas({ dimensiones: [{ clave: "sexo", tipo: "sexo" }, { clave: "c", tipo: "categorica", niveles: [] }] });
    expect(d!.dimensiones.map((x) => x.reparto)).toEqual(["censo", "igual"]);
  });
});

describe("cuotas en las dos formas", () => {
  it("la forma nueva es {celda, n}", () => {
    expect(normalizarCuotaDeCelda({ celda: { sexo: "mujer", condicion: "cursa" }, n: 50 })).toEqual({ celda: { sexo: "mujer", condicion: "cursa" }, n: 50 });
  });

  it("la heredada {sexo, rango_id, rango_edad, n} pasa a {sexo, edad}; Total quita el sexo", () => {
    expect(normalizarCuotaDeCelda({ sexo: "Hombre", rango_id: "r1", rango_edad: "18 a 29", n: 12 })).toEqual({ celda: { sexo: "hombre", edad: "r1" }, n: 12 });
    expect(normalizarCuotaDeCelda({ sexo: "Total", rango_id: "r2", rango_edad: "30 a más", n: 7 })).toEqual({ celda: { edad: "r2" }, n: 7 });
  });
});

describe("normalizarVistaCuotas", () => {
  it("lee la vista declarada con unidades, fichas y avisos", () => {
    const v = normalizarVistaCuotas({
      ok: true, fase: "field", schema: "cuotas_canonicas_v1", declarado: true,
      dimensiones: [{ clave: "sexo", etiqueta: "Sexo", tipo: "sexo", reparto: "igual", niveles: [] }],
      unidades: [{ tipo: "sede", id: "cusco", nombre: "Cusco", n: 200, zonas: ["080101", "080104"], dimensiones: ["sexo"], cuotas: [{ celda: { sexo: "hombre" }, n: 100 }], sede: "cusco" }],
      fichas: [{ ump: 1, sede: "cusco", zona_o_area: "periurbano", rango_encuestas: { desde: 1, hasta: 8 }, metas: [{ celda: { sexo: "hombre" }, n: 2 }], estrato: { lugar: "periurbano" }, area_asignada: ["0801010040"], tope_por_punto: 10 }],
      avisos: [{ level: "warn", code: "W_AREA_TOPE_INSUFICIENTE", unidad: "cusco", message: "El área pide 60 encuestas." }],
      sample_fingerprint: "abc",
    });
    expect(v.declarado).toBe(true);
    expect(v.unidades[0]).toMatchObject({ tipo: "sede", n: 200, zonas: ["080101", "080104"] });
    expect(v.fichas[0]).toMatchObject({ ump: 1, rango_encuestas: { desde: 1, hasta: 8 }, estrato: { lugar: "periurbano" }, tope_por_punto: 10 });
    expect(v.avisos).toEqual([{ codigo: "W_AREA_TOPE_INSUFICIENTE", mensaje: "El área pide 60 encuestas.", unidad: "cusco" }]);
    expect(v.huella).toBe("abc");
  });

  it("tolera la forma heredada: sin unidades ni catálogo, los arma desde las zonas", () => {
    const v = normalizarVistaCuotas({ zonas: [{ id_zona: "150110", ubigeo: "150110", nombre: "Comas", n: 10, cuotas: [{ sexo: "Hombre", rango_id: "r1", rango_edad: "18 a 29", n: 5 }, { sexo: "Mujer", rango_id: "r1", rango_edad: "18 a 29", n: 5 }] }] });
    expect(v.declarado).toBe(false);
    expect(v.unidades).toHaveLength(1);
    expect(v.unidades[0]).toMatchObject({ tipo: "zona", id: "150110", dimensiones: ["sexo", "edad"] });
    expect(v.dimensiones.map((d) => d.clave)).toEqual(["sexo", "edad"]);
    expect(v.fichas).toEqual([]);
  });

  it("basura no rompe", () => {
    const v = normalizarVistaCuotas("x");
    expect(v.unidades).toEqual([]);
    expect(v.avisos).toEqual([]);
  });
});

describe("causaDelError", () => {
  it("quita el código del motor y deja la causa", () => {
    expect(causaDelError(new ApiError("E_HOJAS_RUTA_DIMENSION_CENSO", "\"Condición\" no tiene población censal."), "x")).toBe("\"Condición\" no tiene población censal.");
    expect(causaDelError("raro", "No se pudo guardar.")).toBe("No se pudo guardar.");
  });
});
