/**
 * K3 (revisión de contratos): una sola definición de "la mayor", por el valor publicado que se dibuja (el porcentaje,
 * ponderado si el estudio pondera), no por los casos sin ponderar cuando viajan. Con ponderación, A tiene más casos
 * (40, 35 %) y B el mayor porcentaje (38 casos, 42 %): la mayor es B con y sin "mostrar casos".
 */
import { describe, expect, it } from "vitest";
import type { Celda, Resultado } from "../modelo/tipos";
import { celdaPorCodigo } from "./Cifra";
import { masFrecuenteDelTotal } from "./opcionDeLaCifra";
import { pesoDeCelda } from "./valorDeCelda";

const celda = (c: Partial<Celda>): Celda => ({ codigo: null, etiqueta: "", segmento_codigo: null, segmento_etiqueta: null, valor: null, n: null, denominador: null, estado: "publicable", estado_crudo: null, valor_total: null, diferencia: null, ...c });
const ponderado = (conCasos: boolean): Resultado => ({
  medida: "frecuencia", variables: ["P1"], cruce: null, corte: [], ponderado: true, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base: 100, avisos: [], partes: [], grupos: [], total: null, codigos: [],
  celdas: [
    celda({ codigo: "1", etiqueta: "A", valor: 0.35, n: conCasos ? 40 : null, denominador: 100 }),
    celda({ codigo: "2", etiqueta: "B", valor: 0.42, n: conCasos ? 38 : null, denominador: 100 }),
    celda({ codigo: "3", etiqueta: "C", valor: 0.23, n: conCasos ? 22 : null, denominador: 100 }),
  ],
}); // prettier-ignore

describe("la mayor es la de mayor valor publicado", () => {
  for (const conCasos of [true, false]) {
    it(`${conCasos ? "con" : "sin"} los casos por opción`, () => {
      const r = ponderado(conCasos);
      expect(masFrecuenteDelTotal(r, "P1", { minimo: { suprimir: 5, insuficiente: 30 } })).toEqual({ codigo: "2" });
      expect(celdaPorCodigo(r, null)?.etiqueta).toBe("B");
    });
  }
  it("el peso de una celda es su valor publicado", () => {
    expect(pesoDeCelda(celda({ valor: 0.42, n: 38 }))).toBe(0.42);
    expect(pesoDeCelda(celda({ valor: null, n: null }))).toBe(0);
  });
});
