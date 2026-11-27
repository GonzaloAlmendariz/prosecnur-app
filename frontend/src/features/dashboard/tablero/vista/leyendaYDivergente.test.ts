import { describe, expect, it } from "vitest";
import { repartoDeLeyenda, saltoNatural, filasParejas } from "../bloques/leyendaPareja";
import { enLaPista, extremos } from "../bloques/variantes/divergente";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Leyendas en fila, parejas u ocultas, y columna de enunciados con tope (ítem 16 del checklist del 2026-11-26). */
describe("reparto de una leyenda", () => {
  it("en una fila si cabe, sin tope de ancho", () => {
    expect(repartoDeLeyenda([80, 90, 70], 400, 16)).toEqual({ filas: [3], ancho: null });
  });

  it("si no cabe, filas parejas con la más larga arriba: 5 van 3 y 2, 7 van 4 y 3, 6 van 3 y 3", () => {
    expect(filasParejas(5, 2)).toEqual([3, 2]);
    expect(filasParejas(7, 2)).toEqual([4, 3]);
    expect(filasParejas(6, 2)).toEqual([3, 3]);
    const cinco = repartoDeLeyenda([100, 100, 100, 100, 100], 450, 10);
    expect(cinco?.filas).toEqual([3, 2]);
    // El ancho que se fija hace que el salto natural caiga donde pide el reparto, no 4 y 1.
    expect(saltoNatural([100, 100, 100, 100, 100], cinco?.ancho ?? 0, 10)).toEqual([3, 2]);
    expect(saltoNatural([100, 100, 100, 100, 100], 450, 10)).toEqual([4, 1]);
    expect(repartoDeLeyenda([100, 100, 100, 100, 100, 100, 100], 450, 10)?.filas).toEqual([4, 3]);
  });

  it("en una tarjeta angosta se oculta: más de tres filas o un rótulo que no cabe entero", () => {
    expect(repartoDeLeyenda([120, 120, 120, 120, 120, 120, 120], 130, 10)).toBeNull();
    expect(repartoDeLeyenda([60, 260], 200, 10)).toBeNull();
    // Bajo una dona el tope es de dos filas.
    expect(repartoDeLeyenda([100, 100, 100, 100, 100], 230, 10, 2)).toBeNull();
    expect(repartoDeLeyenda([100, 100, 100, 100, 100], 230, 10, 3)?.filas).toEqual([2, 2, 1]);
  });

  it("oculta no deja hueco: sale del flujo", () => {
    const css = readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../bloques/bloques.css"), "utf8");
    expect(css).toMatch(/:is\(\.tb-escala-ley, \.tb-dona-ley\)\[data-oculta="si"\] \{ display: none; \}/);
  });
});

describe("barras divergentes", () => {
  it("la columna de enunciados tiene tope de 40 % y las barras usan el resto", () => {
    const css = readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../bloques/variantes.css"), "utf8");
    expect(css).toMatch(/\.tb-div \{[^}]*grid-template-columns: fit-content\(40%\) minmax\(0, 1fr\)/);
  });

  it("el centro queda donde lo pide la escala y los tramos llenan la pista", () => {
    const e = extremos([
      { tramos: [], residuales: [], izquierda: 0.2, derecha: 0.6 },
      { tramos: [], residuales: [], izquierda: 0.1, derecha: 0.7 },
    ]);
    expect(e.izquierda).toBeCloseTo(0.2);
    expect(e.total).toBeCloseTo(0.9);
    expect(enLaPista({ desde: -0.2, ancho: 0.2 }, e).left).toBeCloseTo(0);
    const ultimo = enLaPista({ desde: 0, ancho: 0.7 }, e);
    expect(ultimo.left + ultimo.width).toBeCloseTo(100);
  });
});
