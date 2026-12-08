/** D7: un estado de filtro oculto para no despejar otra categoría dice esa causa, no que su base es chica. */
import { describe, expect, it } from "vitest";
import { normalizarResultado } from "../modelo/normalizar";
import { causaDelResultado } from "./causas";

const minimo = { suprimir: 5, insuficiente: 30 };

const oculto = (avisos: { codigo: string; mensaje: string }[]) => {
  const r = normalizarResultado({
    medida: "frecuencia", variables: ["D1"], cruce: null, corte: [{ variable: "E2_sex", codigo: "1" }], ponderado: false, escala: "proporcion",
    base: null, avisos, celdas: [{ codigo: "1", etiqueta: "Sí", segmento_codigo: null, segmento_etiqueta: null, valor: null, n: null, denominador: null, estado: "suprimida" }],
  });
  if (!r) throw new Error("vacío");
  return r;
};

describe("causa de un estado oculto por D7", () => {
  it("dice que se oculta para no revelar otra categoría", () => {
    expect(causaDelResultado(oculto([{ codigo: "estado_protege_otro", mensaje: "" }]), minimo))
      .toBe("Se oculta para no revelar otra categoría de este filtro, que tiene menos de 5 casos.");
  });
  it("sin ese aviso conserva la causa de siempre", () => {
    expect(causaDelResultado(oculto([]), minimo)).not.toContain("no revelar");
  });
});
