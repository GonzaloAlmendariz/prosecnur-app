import { describe, expect, it } from "vitest";
import type { Celda } from "../../modelo/tipos";
import { filaDivergente, mediaPista } from "./divergente";

const celda = (codigo: string, valor: number, etiqueta = codigo): Celda =>
  ({ codigo, etiqueta, valor, n: 10, denominador: 100, estado: "publicable", segmento_codigo: null, segmento_etiqueta: null }) as unknown as Celda;

describe("barras divergentes", () => {
  it("parte el neutro por el centro y lleva cada lado hacia afuera", () => {
    const f = filaDivergente([celda("1", 0.1), celda("2", 0.2), celda("3", 0.2), celda("4", 0.3), celda("5", 0.15), celda("9", 0.05, "No sabe")], (c) => c.codigo === "9");
    expect(f.residuales.map((c) => c.codigo)).toEqual(["9"]);
    const de = (codigo: string) => f.tramos.find((t) => t.celda.codigo === codigo);
    expect(de("3")).toMatchObject({ desde: -0.1, ancho: 0.2 });
    expect(de("2")?.desde).toBeCloseTo(-0.3);
    expect(de("1")?.desde).toBeCloseTo(-0.4);
    expect(de("4")?.desde).toBeCloseTo(0.1);
    expect(de("5")?.desde).toBeCloseTo(0.4);
    expect(f.izquierda).toBeCloseTo(0.4);
    expect(f.derecha).toBeCloseTo(0.55);
    // Los extremos llevan el tono más lejano de su lado.
    expect(de("1")?.tono).toContain("escala-1");
    expect(de("5")?.tono).toContain("escala-4");
    expect(de("3")?.tono).toContain("neutro");
  });

  it("sin neutro con un número par de respuestas, y la media pista común a todas las filas", () => {
    const a = filaDivergente([celda("1", 0.25), celda("2", 0.25), celda("3", 0.3), celda("4", 0.2)], () => false);
    expect(a.tramos.some((t) => t.tono.includes("neutro"))).toBe(false);
    expect(a.izquierda).toBeCloseTo(0.5);
    const b = filaDivergente([celda("1", 0.7), celda("2", 0.1), celda("3", 0.1), celda("4", 0.1)], () => false);
    expect(mediaPista([a, b])).toBeCloseTo(0.8);
  });
});
