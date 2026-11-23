/**
 * El pie de un cruce de una pregunta de varias opciones dice lo mismo que el de la pregunta sola: su base son
 * quienes marcaron alguna opción. El cruce trae `medida` "cruce"; lo que lo distingue es `proporciones_suman_uno`.
 */
import { describe, expect, it } from "vitest";
import { normalizarResultado } from "../modelo/normalizar";
import { textoDeBase } from "./causas";

const resultado = (medida: string, suman: boolean | null) => {
  const r = normalizarResultado({
    medida, variables: ["D1"], cruce: medida === "cruce" ? "E2_sex" : null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cruces_cuestionario",
    proporciones_suman_uno: suman, base: 560, avisos: [], celdas: [{ codigo: "1", etiqueta: "Radio", segmento_codigo: null, segmento_etiqueta: null, valor: 0.4, n: 224, denominador: 560, estado: "publicable" }],
  });
  if (!r) throw new Error("vacío");
  return r;
};

describe("textoDeBase", () => {
  it("un cruce de varias opciones aclara su base", () => {
    expect(textoDeBase(resultado("cruce", false))).toBe("Base: 560 casos que marcaron alguna opción");
  });
  it("un cruce de una sola respuesta y la pregunta múltiple conservan su texto", () => {
    expect(textoDeBase(resultado("cruce", null))).toBe("Base: 560 casos");
    expect(textoDeBase(resultado("cruce", true))).toBe("Base: 560 casos");
    expect(textoDeBase(resultado("multiple", false))).toBe("Base: 560 casos que marcaron alguna opción");
  });
});
