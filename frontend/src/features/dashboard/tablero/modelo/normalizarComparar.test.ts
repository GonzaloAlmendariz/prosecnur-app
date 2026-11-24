/**
 * Lo que el motor entrega para comparar gráficos (contrato E3, sección 22): el aviso `grupos_sobre_otra_base` con sus
 * dos bases y `tema.animacion_comparar`.
 */

import { describe, expect, it } from "vitest";
import { notaDeAviso, notasDeAvisos } from "../bloques/causas";
import { animacionAlComparar, normalizarResultado, normalizarTablero } from "./normalizar";
import type { Aviso } from "./tipos";

const CRUCE = {
  medida: "cruce",
  variables: ["M4_employment"],
  cruce: "E2_sex",
  corte: [],
  ponderado: false,
  escala: "proporcion",
  orden_filas: "cuestionario",
  proporciones_suman_uno: true,
  base: 1073,
  celdas: [{ codigo: "1", etiqueta: "Formal", segmento_codigo: "1", segmento_etiqueta: "Hombre", valor: 0.5632, n: null, denominador: 538, estado: "publicable" }],
  partes: [],
  grupos: [],
  total: null,
  codigos: [],
};

// Ejemplo real del contrato (acnur_acg, Cruces con una exclusión de Ate).
const AVISO_REAL = {
  codigo: "grupos_sobre_otra_base",
  mensaje: "Los grupos suman 1,073 casos y el total, 1,283: la base de Cruces tiene 210 casos menos, porque sus exclusiones de categorías quitan casos de toda la base.",
  base_total: 1283,
  base_grupos: 1073,
  sin_respuesta: 0,
};

describe("aviso de dos bases al comparar (22.1)", () => {
  it("el normalizador conserva base_total, base_grupos y sin_respuesta", () => {
    const r = normalizarResultado({ ...CRUCE, avisos: [AVISO_REAL] });
    expect(r?.avisos[0]).toMatchObject({ codigo: "grupos_sobre_otra_base", base_total: 1283, base_grupos: 1073, sin_respuesta: 0 });
  });

  it("un aviso sin esos campos no los inventa", () => {
    const r = normalizarResultado({ ...CRUCE, avisos: [{ codigo: "base_pequena", mensaje: "", umbral: 30 }] });
    expect(r?.avisos[0]).not.toHaveProperty("base_total");
    expect(r?.avisos[0]).not.toHaveProperty("sin_respuesta");
  });

  it("la nota dice las dos bases tal como vienen, sin restar", () => {
    const r = normalizarResultado({ ...CRUCE, avisos: [AVISO_REAL] });
    expect(notasDeAvisos(r?.avisos ?? [])).toEqual(["Total: 1,283 casos; grupos: 1,073"]);
    const conSinRespuesta = normalizarResultado({ ...CRUCE, avisos: [{ ...AVISO_REAL, base_grupos: 31, sin_respuesta: 1042 }] });
    expect(notasDeAvisos(conSinRespuesta?.avisos ?? [])).toEqual(["Total: 1,283 casos; grupos: 31"]);
  });

  it("sin las dos bases no hay nota", () => {
    const sinBases: Aviso = { codigo: "grupos_sobre_otra_base", mensaje: "x", etiquetas: [], codigos: [], casos: null };
    expect(notaDeAviso(sinBases)).toBeNull();
  });

  it("la tarjeta de diferencias sigue con el suyo: la app no lo redacta como el de los grupos", () => {
    const tarjeta: Aviso = { codigo: "total_sobre_otra_base", mensaje: "El total es de otra base.", etiquetas: [], codigos: [], casos: null, base_total: 1283, base_grupos: 1073 };
    expect(notaDeAviso(tarjeta)).toBeNull();
  });
});

describe("animación al comparar (22.2)", () => {
  it("se lee del tema; ausente o nula vale vuelo", () => {
    expect(animacionAlComparar(normalizarTablero({ tema: { modo: "claro", animacion_comparar: "division" } }).tema)).toBe("division");
    expect(animacionAlComparar(normalizarTablero({ tema: { animacion_comparar: "fundido" } }).tema)).toBe("fundido");
    expect(animacionAlComparar(normalizarTablero({ tema: { modo: "claro" } }).tema)).toBe("vuelo");
    expect(animacionAlComparar(normalizarTablero({ tema: { animacion_comparar: null } }).tema)).toBe("vuelo");
    expect(animacionAlComparar(normalizarTablero({ tema: { animacion_comparar: {} } }).tema)).toBe("vuelo");
  });

  it("el modelo no escribe la clave cuando falta", () => {
    expect(normalizarTablero({ tema: { modo: "claro" } }).tema).not.toHaveProperty("animacion_comparar");
  });

  it("otro valor falla como en R (otra palabra, mayúsculas, vacío, número, sí/no)", () => {
    for (const malo of ["salto", "Vuelo", "", 1, true]) {
      expect(() => normalizarTablero({ tema: { animacion_comparar: malo } })).toThrow(/animación al comparar/);
    }
  });
});
