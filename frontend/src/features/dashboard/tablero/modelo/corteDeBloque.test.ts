import { describe, expect, it } from "vitest";
import { claveDeCorte, codigosDelFiltro, corteDelBloque, fijosDe, notaDeFiltros, respondeAlLector, segmentoDe } from "./corteDeBloque";
import type { Bloque, Consulta, Filtro, TipoBloque } from "./tipos";

function consulta(c: Partial<Consulta> = {}): Consulta {
  return { medida: "frecuencia", variables: ["P1"], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null, ...c };
}
function bloque(tipo: TipoBloque, c: Partial<Consulta> | null = {}): Bloque {
  return {
    id: "b1",
    tipo,
    posicion: { col: 0, fila: 0, ancho: 4, alto: 4 },
    consulta: c === null ? null : consulta(c),
    aspecto: {},
    interaccion: {},
    animacion: {},
  };
}
const sexo: Filtro = { variable: "sexo", codigo: "1" };
const edu: Filtro = { variable: "edu", codigo: "2" };
const rotulo = (v: string) => ({ sexo: "Sexo", edu: "Nivel educativo", ciclo: "Ciclo" })[v] ?? v;

describe("qué filtro pide cada bloque", () => {
  it("sin filtro del lector no pide ninguno", () => {
    const c = corteDelBloque(bloque("barras"), null, []);
    expect(c.aplica).toEqual([]);
    expect(c.ignorados).toEqual([]);
    expect(notaDeFiltros(c, rotulo)).toBeNull();
  });

  it("aplica hasta dos filtros del lector", () => {
    expect(corteDelBloque(bloque("barras"), null, [sexo, edu]).aplica).toEqual([sexo, edu]);
  });

  it("un bloque con consulta.cortes = false no responde y lo dice", () => {
    const b = bloque("barras", { cortes: false });
    expect(respondeAlLector(b)).toBe(false);
    const c = corteDelBloque(b, null, [sexo]);
    expect(c.aplica).toEqual([]);
    expect(c.ignorados).toEqual([{ ...sexo, causa: "no_responde" }]);
    expect(notaDeFiltros(c, rotulo)).toBe("No responde al filtro Sexo");
    expect(notaDeFiltros(corteDelBloque(b, null, [sexo, edu]), rotulo)).toBe(
      "No responde a los filtros Sexo y Nivel educativo",
    );
  });

  it("un filtro sobre la variable del propio bloque no lo parte: muestra el total y marca la categoría", () => {
    const c = corteDelBloque(bloque("barras", { variables: ["sexo"] }), null, [sexo, edu]);
    expect(c.aplica).toEqual([edu]);
    expect(c.propios).toEqual([sexo]);
    expect(c.ignorados).toEqual([]);
    expect(codigosDelFiltro([sexo, edu], "sexo")).toEqual(["1"]);
    expect(codigosDelFiltro([edu], "sexo")).toBeNull();
  });

  it("varias opciones de un filtro cuentan como un solo corte y la clave no depende del orden", () => {
    const sexo2 = { variable: "sexo", codigo: "2" };
    const c = corteDelBloque(bloque("barras", { variables: ["edu"] }), null, [sexo, sexo2, edu]);
    expect(c.aplica).toEqual([sexo, sexo2]);
    expect(c.ignorados).toEqual([]);
    expect(codigosDelFiltro([sexo, sexo2], "sexo")).toEqual(["1", "2"]);
    expect(claveDeCorte([sexo2, sexo])).toBe(claveDeCorte([sexo, sexo2]));
  });

  it("los fijos van primero, cuentan para el tope y el pie los nombra", () => {
    const b = bloque("barras", { filtro: { variable: "ciclo", codigo: "5" } });
    const c = corteDelBloque(b, { filtro: { variable: "edu", codigo: "3" } }, [sexo, edu]);
    expect(c.aplica).toEqual([{ variable: "ciclo", codigo: "5" }, { variable: "edu", codigo: "3" }]);
    expect(c.fijos.map((f) => f.nivel)).toEqual(["bloque", "pagina"]);
    // El del lector sobre la misma variable que el fijo de la página no cuenta dos veces; Sexo queda fuera por el tope.
    expect(c.ignorados).toEqual([{ ...sexo, causa: "tope" }]);
    expect(notaDeFiltros(c, rotulo)).toBe(
      "Filtrado por Ciclo. Filtrado por Nivel educativo. No responde al filtro Sexo: admite hasta dos preguntas",
    );
  });

  it("un fijo sobre una variable propia no se aplica", () => {
    expect(fijosDe(bloque("barras", { variables: ["edu"] }), { filtro: edu })).toEqual([]);
  });

  it("un cruce admite un solo filtro: con dos serían tres variables", () => {
    const b = bloque("cruce", { medida: "cruce", cruce: "edad" });
    expect(segmentoDe(b)).toBe("edad");
    const c = corteDelBloque(b, null, [sexo, edu]);
    expect(c.aplica).toEqual([sexo]);
    expect(c.ignorados).toEqual([{ ...edu, causa: "tope" }]);
    expect(notaDeFiltros(c, rotulo)).toBe("No responde al filtro Nivel educativo: admite hasta dos preguntas");
    // El filtro sobre el segmento no parte el cruce.
    expect(corteDelBloque(b, null, [{ variable: "edad", codigo: "1" }]).propios).toHaveLength(1);
  });

  it("unas barras con medida cruce también están partidas por su segmento (contrato E8, 13.3)", () => {
    // R cuenta el segmento por la medida: sin esto el visor pedía dos filtros y el paquete no traía el bloque.
    const b = bloque("barras", { medida: "cruce", cruce: "edad" });
    expect(segmentoDe(b)).toBe("edad");
    const c = corteDelBloque(b, null, [sexo, edu]);
    expect(c.aplica).toEqual([sexo]);
    expect(c.conSegmento).toBe(true);
    expect(corteDelBloque(b, null, [{ variable: "edad", codigo: "1" }]).propios).toHaveLength(1);
    // Una frecuencia con `cruce` olvidado no se parte, y un mapa se mide por su territorio, no por la medida.
    expect(segmentoDe(bloque("barras", { cruce: "edad" }))).toBeNull();
    expect(segmentoDe(bloque("mapa_resultado", { medida: "promedio", cruce: "distrito" }))).toBeNull();
  });

  it("los bloques sin datos no piden filtros", () => {
    const c = corteDelBloque(bloque("texto", null), null, [sexo]);
    expect(c.aplica).toEqual([]);
    expect(notaDeFiltros(c, rotulo)).toBeNull();
  });

  it("clave estable del corte", () => {
    expect(claveDeCorte([])).toBe("");
    expect(claveDeCorte([sexo, edu])).toBe("sexo=1+edu=2");
  });
});

describe("la nota de filtros nunca muestra el nombre interno (QA E3)", () => {
  it("sin rótulo del documento no nombra la pregunta", () => {
    const b = { id: "b", tipo: "barras" as const, posicion: { col: 0, fila: 0, ancho: 4, alto: 4 }, consulta: { medida: "frecuencia" as const, variables: ["A7"], cruce: null, cortes: true, filtro: { variable: "E2_sex", codigo: "2" }, items: [], comparar_total: false, base_datos: null }, aspecto: {}, interaccion: {}, animacion: {} };
    const nota = notaDeFiltros(corteDelBloque(b, null, []), () => null);
    // Sin rótulo de la categoría no hay nota: "Filtro fijo del bloque" era jerga.
    expect(nota).toBeNull();
    expect(notaDeFiltros(corteDelBloque(b, null, []), () => null, () => "Mujer")).toBe("Mujer");
  });
});

describe("la nota del filtro fijo nombra pregunta y categoría (QA E3, G3)", () => {
  it("rótulo corto y categoría, sin signos encadenados", () => {
    const b = { id: "b", tipo: "barras" as const, posicion: { col: 0, fila: 0, ancho: 4, alto: 4 }, consulta: { medida: "frecuencia" as const, variables: ["A7"], cruce: null, cortes: true, filtro: { variable: "E2_sex", codigo: "1" }, items: [], comparar_total: false, base_datos: null }, aspecto: {}, interaccion: {}, animacion: {} };
    const nota = notaDeFiltros(corteDelBloque(b, null, []), () => "Sexo", (_v, c) => (c === "1" ? "Hombre" : null));
    expect(nota).toBe("Sexo: Hombre");
    expect(nota).not.toMatch(/[?¿]/);
  });
});
