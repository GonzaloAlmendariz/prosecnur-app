/**
 * "Comparar por" (contrato de escenas, 1.10): los mismos casos que
 * `api/tests/testthat/test-dashboard-tablero-escenas.R`, sección 3, para que la derivación de
 * TypeScript y la de R no se separen.
 */
import { describe, expect, it } from "vitest";

import { bloqueComparado, consultaComparada, esComparable, motivoSinComparar, motivoSinCompararEnVivo } from "./consultaComparada";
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

  it("solo un bloque de una pregunta, sin segmento, de frecuencia, múltiple o promedio es comparable", () => {
    expect(esComparable(b)).toBe(true);
    expect(motivoSinComparar({ ...b, tipo: "mapa_resultado" })).toBe("tipo");
    expect(motivoSinComparar({ tipo: "cruce", consulta: consultaComparada(q, "E2_sex") })).toBe("con_segmento");
    expect(motivoSinComparar({ ...b, consulta: { ...q, medida: "conteo" } })).toBe("medida");
    expect(motivoSinComparar({ ...b, consulta: { ...q, variables: ["A", "B"] } })).toBe("varias_preguntas");
    expect(motivoSinComparar({ ...b, consulta: { ...q, medida: "promedio", cruce: "E2_sex" } })).toBe("con_segmento");
    expect(motivoSinComparar({ ...b, tipo: "texto", consulta: null })).toBe("sin_consulta");
    expect(motivoSinComparar({ ...b, consulta: { ...q, comparar_bases: [{ base_datos: "b2", variable: "A7_trust" }] } })).toBe("compara_bases");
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

describe("comparar en vivo: la batería, el radar y la tabla de varias preguntas (tanda 4)", () => {
  const varias: Consulta = { ...q, variables: ["S1", "S2", "S3"], filtro: null };
  it("la regla guardada (gemela de R) no los compara; la de la app con el motor sí", () => {
    for (const tipo of ["escala", "radar", "tabla"] as const) {
      expect(motivoSinComparar({ tipo, consulta: varias })).toBe("varias_preguntas");
      expect(motivoSinCompararEnVivo({ tipo, consulta: varias })).toBeNull();
    }
    expect(motivoSinCompararEnVivo({ tipo: "radar", consulta: { ...varias, medida: "promedio" } })).toBeNull();
  });
  it("lo demás sigue sin compararse en vivo, con su motivo", () => {
    expect(motivoSinCompararEnVivo({ tipo: "lineas", consulta: varias })).toBe("varias_preguntas");
    expect(motivoSinCompararEnVivo({ tipo: "escala", consulta: { ...varias, medida: "multiple" } })).toBe("varias_preguntas");
    expect(motivoSinCompararEnVivo({ tipo: "escala", consulta: { ...varias, items: [{ id: "i1", medida: "frecuencia", variables: ["S1"], codigo: "1" }] } })).toBe("con_items");
    expect(motivoSinCompararEnVivo({ tipo: "mapa_calor", consulta: { ...varias, cruce: "E2_sex" } })).toBe("con_segmento");
    expect(motivoSinCompararEnVivo(b)).toBeNull();
  });
  it("el bloque comparado de varias preguntas conserva su tipo, con cada pregunta partida por la de comparar", () => {
    const e: Bloque = { ...b, tipo: "escala", consulta: varias };
    const c = bloqueComparado(e, "E2_sex");
    expect(c.tipo).toBe("escala");
    expect(c.consulta).toMatchObject({ medida: "cruce", cruce: "E2_sex", variables: ["S1", "S2", "S3"] });
  });
});
