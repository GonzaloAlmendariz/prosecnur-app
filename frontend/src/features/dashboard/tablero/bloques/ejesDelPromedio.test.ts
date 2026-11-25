/**
 * Ejes de un promedio, revisión metodológica del 2026-11-24 (M10):
 * - sin los códigos de la escala, el eje sale de los valores publicados y se dice; nunca una escala de 1 a 5 inventada;
 * - una media negativa no se dibuja pegada a 0: el eje incluye el menor valor.
 */
import { describe, expect, it } from "vitest";
import type { Celda, Resultado } from "../modelo/tipos";
import { cifrasDeLaMedia } from "./comparado/cifras";
import { escalaDelIndicador, nombreDelIndicador, posicionEnEscala } from "./indicador";

const celda = (c: Partial<Celda>): Celda => ({ codigo: null, etiqueta: "", segmento_codigo: null, segmento_etiqueta: null, valor: null, n: null, denominador: null, estado: "publicable", estado_crudo: null, valor_total: null, diferencia: null, ...c });
const res = (r: Partial<Resultado>): Resultado => ({ medida: "promedio", variables: [], cruce: null, corte: [], ponderado: false, escala: "media", orden_filas: "cuestionario", proporciones_suman_uno: null, base: 600, avisos: [], celdas: [], partes: [], grupos: [], total: null, codigos: [], ...r });
const promedio = { tipo: "promedio" } as const;

describe("M10: promedio sin los códigos de la escala", () => {
  const sinCodigos = [res({ celdas: [celda({ codigo: "promedio", valor: 2.8 })] }), res({ celdas: [celda({ codigo: "promedio", valor: 4.1 })] })];

  it("el eje va del menor al mayor valor publicado, no de 1 a 5", () => {
    expect(escalaDelIndicador(sinCodigos, promedio)).toEqual({ tipo: "promedio", min: 2.8, max: 4.1, origen: "valores" });
  });

  it("y lo dice", () => {
    expect(nombreDelIndicador(sinCodigos, promedio)).toBe("Promedio (eje del menor al mayor valor)");
  });

  it("con los códigos, la escala de siempre", () => {
    const conCodigos = [res({ codigos: ["1", "2", "3", "4", "5"], celdas: [celda({ valor: 3.2 })] })];
    expect(escalaDelIndicador(conCodigos, promedio)).toEqual({ tipo: "promedio", min: 1, max: 5 });
    expect(nombreDelIndicador(conCodigos, promedio)).toBe("Promedio, de 1 a 5");
  });
});

describe("M10: una media negativa", () => {
  it("el eje incluye el menor valor y la media negativa no queda pegada a 0", () => {
    const total = res({ medida: "media", celdas: [celda({ valor: -1.5 })] });
    const grupos = res({ medida: "media", celdas: [celda({ segmento_codigo: "1", valor: -4 }), celda({ segmento_codigo: "2", valor: 2 })] });
    const c = cifrasDeLaMedia(grupos, total, [
      { codigo: "1", etiqueta: "A", base: 100, chica: false },
      { codigo: "2", etiqueta: "B", base: 100, chica: false },
    ]);
    expect(c.escala).toMatchObject({ tipo: "promedio", min: -4, max: 2 });
    expect(posicionEnEscala(-4, c.escala)).toBe(0);
    expect(posicionEnEscala(-1.5, c.escala)).toBeGreaterThan(0);
  });

  it("con todas positivas, desde 0 como antes", () => {
    const grupos = res({ medida: "media", celdas: [celda({ segmento_codigo: "1", valor: 40 }), celda({ segmento_codigo: "2", valor: 42 })] });
    expect(cifrasDeLaMedia(grupos, null, [{ codigo: "1", etiqueta: "A", base: 100, chica: false }, { codigo: "2", etiqueta: "B", base: 100, chica: false }]).escala).toMatchObject({ min: 0, max: 42 });
  });
});
