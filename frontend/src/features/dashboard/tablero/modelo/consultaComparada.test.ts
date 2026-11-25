/**
 * "Comparar por" (contrato de escenas, 1.10): los mismos casos que
 * `api/tests/testthat/test-dashboard-tablero-escenas.R`, sección 3, para que la derivación de
 * TypeScript y la de R no se separen.
 */
import { describe, expect, it } from "vitest";

import { bloqueComparado, consultaComparada, consultaDelGrupo, consultaDelItem, consultaSustituida, esComparable, motivoDelPaqueteAnterior, motivoSinComparar, viaDeComparar } from "./consultaComparada";
import type { Bloque, Consulta } from "./tipos";

const q: Consulta = {
  medida: "frecuencia",
  variables: ["A7_trust"],
  cruce: null,
  cortes: true,
  filtro: { variable: "M3_edu", codigo: "3" },
  items: [],
  comparar_total: true,
  base_datos: null,
};
const b: Bloque = { id: "b", tipo: "barras", posicion: { col: 0, fila: 0, ancho: 6, alto: 4 }, consulta: q, aspecto: {}, interaccion: {}, animacion: {} };

describe("consulta comparada", () => {
  it("frecuencia y múltiple pasan a cruce, promedio sigue promedio; lo demás se conserva", () => {
    const c1 = consultaComparada(q, "E2_sex");
    expect(c1.medida).toBe("cruce");
    expect(c1.cruce).toBe("E2_sex");
    const { medida: _m, cruce: _c, ...resto } = c1;
    const { medida: _m0, cruce: _c0, ...resto0 } = q;
    expect(resto).toEqual(resto0);
    expect(Object.keys(c1)).toEqual(Object.keys(q));
    expect(consultaComparada({ ...q, medida: "multiple" }, "E2_sex").medida).toBe("cruce");
    expect(consultaComparada({ ...q, medida: "promedio" }, "E2_sex").medida).toBe("promedio");
  });

  it("una sola regla (tanda 8): se compara todo bloque con una vía; lo demás dice su motivo", () => {
    expect(esComparable(b)).toBe(true);
    expect(motivoSinComparar({ ...b, tipo: "mapa_resultado" })).toBeNull();
    expect(motivoSinComparar({ ...b, tipo: "mapa_resultado", consulta: { ...q, cruce: "E2_sex" } })).toBe("tipo");
    expect(motivoSinComparar({ tipo: "cruce", consulta: consultaComparada(q, "E2_sex") })).toBeNull();
    expect(motivoSinComparar({ tipo: "barras", consulta: consultaComparada(q, "E2_sex") })).toBe("con_segmento");
    expect(motivoSinComparar({ ...b, consulta: { ...q, medida: "conteo" } })).toBe("medida");
    expect(motivoSinComparar({ ...b, consulta: { ...q, variables: ["A", "B"] } })).toBe("varias_preguntas");
    expect(motivoSinComparar({ ...b, consulta: { ...q, medida: "promedio", cruce: "E2_sex" } })).toBe("con_segmento");
    expect(motivoSinComparar({ ...b, tipo: "texto", consulta: null })).toBe("sin_consulta");
    expect(motivoSinComparar({ ...b, consulta: { ...q, comparar_bases: [{ base_datos: "b2", variable: "A7_trust" }] } })).toBe("compara_bases");
    // Comparar bases se dice antes que la medida: una media que compara bases no es "medida".
    expect(motivoSinComparar({ tipo: "cifra", consulta: { ...q, medida: "media", comparar_bases: [{ base_datos: "b2", variable: "A7_trust" }] } })).toBe("compara_bases");
  });

  it("la regla de antes de la tanda 8 solo queda para leer un paquete armado entonces", () => {
    expect(motivoDelPaqueteAnterior(b)).toBeNull();
    expect(motivoDelPaqueteAnterior({ tipo: "escala", consulta: { ...q, variables: ["S1", "S2"] } })).toBe("varias_preguntas");
    expect(motivoDelPaqueteAnterior({ tipo: "cifra", consulta: { ...q, medida: "media" } })).toBe("medida");
    expect(motivoDelPaqueteAnterior({ tipo: "mapa_resultado", consulta: q })).toBe("tipo");
  });

  it("el bloque comparado conserva su id: barras agrupadas por opción, o barras por segmento en un promedio", () => {
    const f = bloqueComparado(b, "E2_sex");
    expect(f.id).toBe("b");
    expect(f.tipo).toBe("cruce");
    expect(f.aspecto.modo_cruce).toBe("agrupadas");
    expect(f.consulta?.cruce).toBe("E2_sex");
    const p = bloqueComparado({ ...b, tipo: "cifra", consulta: { ...q, medida: "promedio" } }, "E2_sex");
    expect(p.tipo).toBe("barras");
    expect(p.consulta?.medida).toBe("promedio");
  });
});

describe("comparar la batería, el radar y la tabla de varias preguntas (tanda 4)", () => {
  const varias: Consulta = { ...q, variables: ["S1", "S2", "S3"], filtro: null };
  it("se comparan en vivo, en el guion y en el publicado: una sola regla", () => {
    for (const tipo of ["escala", "radar", "tabla"] as const) expect(motivoSinComparar({ tipo, consulta: varias })).toBeNull();
    expect(motivoSinComparar({ tipo: "radar", consulta: { ...varias, medida: "promedio" } })).toBeNull();
  });
  it("lo demás sigue sin compararse, con su motivo", () => {
    expect(motivoSinComparar({ tipo: "lineas", consulta: varias })).toBe("varias_preguntas");
    expect(motivoSinComparar({ tipo: "escala", consulta: { ...varias, medida: "multiple" } })).toBe("varias_preguntas");
    expect(motivoSinComparar({ tipo: "escala", consulta: { ...varias, items: [{ id: "i1", medida: "frecuencia", variables: ["S1"], codigo: "1" }] } })).toBe("con_items");
    expect(motivoSinComparar(b)).toBeNull();
  });
  it("el bloque comparado de varias preguntas conserva su tipo, con cada pregunta partida por la de comparar", () => {
    const e: Bloque = { ...b, tipo: "escala", consulta: varias };
    const c = bloqueComparado(e, "E2_sex");
    expect(c.tipo).toBe("escala");
    expect(c.consulta).toMatchObject({ medida: "cruce", cruce: "E2_sex", variables: ["S1", "S2", "S3"] });
  });
});

describe("comparar por partes (tanda 6): de dónde salen las cifras de cada grupo", () => {
  const varias: Consulta = { ...q, variables: ["S1", "S2"], filtro: null };
  it("cada tipo con su vía: cruce (C), grupo por grupo (F), por ítem, por mapa (M) o paneles y sustitución", () => {
    expect(viaDeComparar(b)).toBe("cruce");
    expect(viaDeComparar({ tipo: "radar", consulta: { ...varias, variables: ["S1", "S2", "S3"] } })).toBe("cruce");
    expect(viaDeComparar({ tipo: "cifra", consulta: { ...q, medida: "media" } })).toBe("grupos");
    expect(viaDeComparar({ tipo: "cifra", consulta: { ...q, medida: "conteo", variables: [] } })).toBe("grupos");
    expect(viaDeComparar({ tipo: "lineas", consulta: { ...varias, cruce: "EDAD" } })).toBe("grupos");
    expect(viaDeComparar({ tipo: "dispersion", consulta: { ...varias, cruce: "DIST" } })).toBe("grupos");
    expect(viaDeComparar({ tipo: "cruce", consulta: { ...q, medida: "cruce", cruce: "EDU" } })).toBe("paneles_o_sustitucion");
    expect(viaDeComparar({ tipo: "mapa_calor", consulta: { ...varias, medida: "cruce", cruce: "EDU" } })).toBe("paneles_o_sustitucion");
    expect(viaDeComparar({ tipo: "mapa_cobertura", consulta: { ...q, medida: "conteo", variables: [] } })).toBe("mapas");
    expect(viaDeComparar({ tipo: "areas", consulta: q })).toBe("mapas");
    const it1 = { id: "i1", medida: "frecuencia" as const, variables: ["A"], codigo: "1" };
    expect(viaDeComparar({ tipo: "fila_cifras", consulta: { ...q, medida: "conteo", variables: [], items: [it1, { ...it1, id: "i2", medida: "promedio" }] } })).toBe("items");
    // Fila mixta (M1, 2026-11-24): el porcentaje sale del cruce; solo la media se pide grupo por grupo.
    expect(viaDeComparar({ tipo: "fila_cifras", consulta: { ...q, medida: "conteo", variables: [], items: [it1, { ...it1, id: "i2", medida: "media" }] } })).toBe("items");
    expect(viaDeComparar({ tipo: "fila_cifras", consulta: { ...q, medida: "conteo", variables: [], items: [{ ...it1, medida: "media" }, { ...it1, id: "i2", medida: "conteo", variables: [] }] } })).toBe("grupos");
    // Sin segmento no hay líneas que comparar; una base comparada no se compara.
    expect(viaDeComparar({ tipo: "lineas", consulta: varias })).toBeNull();
    expect(viaDeComparar({ tipo: "lineas", consulta: { ...varias, cruce: "EDAD", comparar_bases: [{ base_datos: "b2", variable: "S1" }] } })).toBeNull();
    expect(motivoSinComparar({ tipo: "lineas", consulta: varias })).toBe("varias_preguntas");
    expect(motivoSinComparar({ tipo: "texto", consulta: null })).toBe("sin_consulta");
  });

  it("lo que se pide por partes se compara también guardado y publicado", () => {
    expect(motivoSinComparar({ tipo: "lineas", consulta: { ...varias, cruce: "EDAD" } })).toBeNull();
    expect(motivoSinComparar({ tipo: "mapa_cobertura", consulta: q })).toBeNull();
    expect(motivoSinComparar({ tipo: "cifra", consulta: { ...q, medida: "media" } })).toBeNull();
    // Una fila con un ítem de porcentaje bien formado sale del cruce de su ítem.
    expect(viaDeComparar({ tipo: "fila_cifras", consulta: { ...q, items: [{ id: "i1", medida: "frecuencia", variables: ["A7_trust"], codigo: "1" }] } })).toBe("items");
  });

  it("las consultas: la del grupo lleva su filtro y apaga comparar con el total; la del ítem se parte; la sustituida cambia el segmento", () => {
    expect(consultaDelGrupo(q, { variable: "SEXO", codigo: "2" })).toMatchObject({ filtro: { variable: "SEXO", codigo: "2" }, comparar_total: false, medida: "frecuencia", cruce: null });
    expect(consultaDelItem({ ...q, items: [] }, { id: "i1", medida: "promedio", variables: ["A"], codigo: null }, "SEXO")).toMatchObject({ medida: "promedio", variables: ["A"], cruce: "SEXO", items: [] });
    expect(consultaDelItem(q, { id: "i1", medida: "frecuencia", variables: ["A"], codigo: "1" }, "SEXO").medida).toBe("cruce");
    expect(consultaSustituida({ ...q, medida: "cruce", cruce: "EDU" }, "SEXO")).toMatchObject({ cruce: "SEXO", medida: "cruce" });
    // El bloque que se dibuja de lo que no sale del cruce es el mismo, con su id.
    const lineas: Bloque = { ...b, tipo: "lineas", consulta: { ...varias, cruce: "EDAD" } };
    expect(bloqueComparado(lineas, "SEXO")).toBe(lineas);
  });
});
