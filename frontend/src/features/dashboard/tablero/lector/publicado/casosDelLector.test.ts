import { describe, expect, it } from "vitest";
import { bloqueDePrueba, resultadoDePrueba } from "../../bloques/pruebaDeBloques";
import type { CargaDeBloque } from "../../modelo/contratoVista";
import type { Pagina } from "../../modelo/tipos";
import { casosDelEstudioEnLaPagina, casosDelFiltro, textoDeCasosDelLector } from "./casosDelLector";

const mujer = [{ variable: "E2_sex", codigo: "2" }];
const casos = bloqueDePrueba("cifra", { medida: "conteo", variables: [] }, { titulo: "Casos" }, "casos");
const sexo = bloqueDePrueba("barras", { variables: ["E2_sex"] }, {}, "sexo");
const pagina: Pagina = { id: "p1", nombre: "Panorama", icono: "", base_datos: null, filtro: null, bloques: [casos, sexo] };
const conteo = (n: number, corte = mujer): CargaDeBloque => ({
  estado: "listo",
  resultado: resultadoDePrueba("conteo", n, [["casos", "Casos", n, n, "publicable", null]], corte),
});

describe("casos del filtro en la cabecera del lector", () => {
  it("toma los casos del bloque de conteo con el mismo corte", () => {
    expect(casosDelFiltro(pagina, { casos: conteo(640) }, mujer)).toBe(640);
  });

  it("sin filtro, sin bloque de conteo o con otro corte no dice nada", () => {
    expect(casosDelFiltro(pagina, { casos: conteo(1283, []) }, [])).toBeNull();
    expect(casosDelFiltro({ ...pagina, bloques: [sexo] }, {}, mujer)).toBeNull();
    expect(casosDelFiltro(pagina, { casos: conteo(1283, []) }, mujer)).toBeNull();
    expect(casosDelFiltro(pagina, { casos: { estado: "cargando" } }, mujer)).toBeNull();
  });

  it("un bloque que no responde a los filtros o con filtro fijo no cuenta", () => {
    const fijo = { ...casos, consulta: { ...casos.consulta!, cortes: false } };
    expect(casosDelFiltro({ ...pagina, bloques: [fijo] }, { casos: conteo(640) }, mujer)).toBeNull();
    expect(casosDelFiltro({ ...pagina, filtro: { variable: "M3_edu", codigo: "1" } }, { casos: conteo(640) }, mujer)).toBeNull();
  });
});

describe("textos de la cabecera", async () => {
  const { textoCasosDelEstudio, textoCasosDelFiltro, textoDeCasos } = await import("../VistaPrevia");
  it("el contador del estudio se nombra como tal y concuerda en número", () => {
    expect(textoCasosDelEstudio(1283)).toBe("1,283 casos en el estudio");
    expect(textoCasosDelEstudio(1)).toBe("1 caso en el estudio");
    expect(textoCasosDelFiltro(640)).toBe("640 casos con el filtro");
    // QA E2, m6: sin espacio antes de la coma.
    expect(textoDeCasos(1283, 597)).toBe("1,283 casos en el estudio, 597 casos con el filtro");
    expect(textoDeCasos(1283, null)).toBe("1,283 casos en el estudio");
  });
});

describe("casos del estudio en la cabecera del visor", () => {
  it("toma los casos del bloque de conteo cuando la página no tiene filtro", () => {
    expect(casosDelEstudioEnLaPagina(pagina, { casos: conteo(1283, []) })).toBe(1283);
  });

  it("con un filtro activo, con filtro fijo o sin bloque de conteo no dice nada", () => {
    expect(casosDelEstudioEnLaPagina(pagina, { casos: conteo(640) })).toBeNull();
    expect(casosDelEstudioEnLaPagina({ ...pagina, filtro: mujer[0] }, { casos: conteo(1283, []) })).toBeNull();
    expect(casosDelEstudioEnLaPagina({ ...pagina, bloques: [sexo] }, {})).toBeNull();
    const fijo = { ...casos, consulta: { ...casos.consulta!, filtro: mujer[0] } };
    expect(casosDelEstudioEnLaPagina({ ...pagina, bloques: [fijo] }, { casos: conteo(1283, []) })).toBeNull();
  });

  it("escribe los casos del estudio y, si los hay, los del filtro", () => {
    expect(textoDeCasosDelLector(1283, null)).toBe("1,283 casos en el estudio");
    expect(textoDeCasosDelLector(1283, 640)).toBe("1,283 casos en el estudio, 640 casos con el filtro");
    expect(textoDeCasosDelLector(1, null, "Docentes")).toBe("1 caso en la base Docentes");
  });
});
