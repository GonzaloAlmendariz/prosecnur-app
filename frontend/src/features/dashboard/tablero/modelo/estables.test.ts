import { describe, expect, it } from "vitest";

import { elDeAntes, igualHasta, mismoBloque, mismoDibujo } from "./estables";
import type { Bloque } from "./tipos";

describe("igualHasta", () => {
  it("compara por contenido hasta la profundidad pedida y por identidad más abajo", () => {
    const hoja = { n: 1 };
    expect(igualHasta({ a: [1, 2], b: { c: "x" } }, { a: [1, 2], b: { c: "x" } }, 2)).toBe(true);
    expect(igualHasta({ a: { b: { n: 1 } } }, { a: { b: { n: 1 } } }, 2)).toBe(false);
    expect(igualHasta({ a: { b: hoja } }, { a: { b: hoja } }, 2)).toBe(true);
    expect(igualHasta({ a: 1 }, { a: 1, b: undefined }, 3)).toBe(false);
    expect(igualHasta([1, 2], [1, 2, 3], 3)).toBe(false);
    expect(igualHasta({ a: 1 }, [1], 3)).toBe(false);
    expect(igualHasta(null, {}, 3)).toBe(false);
  });
  it("dos funciones distintas no son iguales aunque hagan lo mismo", () => {
    expect(igualHasta({ f: () => 1 }, { f: () => 1 }, 3)).toBe(false);
  });
});

describe("elDeAntes", () => {
  it("entrega el objeto anterior si el nuevo es igual, y el nuevo si cambió", () => {
    const previos: { tema: Record<string, string>; modo: string }[] = [];
    const uno = elDeAntes(previos, { tema: { acento: "a" }, modo: "editor" }, 2);
    expect(elDeAntes(previos, { tema: { acento: "a" }, modo: "editor" }, 2)).toBe(uno);
    const otro = elDeAntes(previos, { tema: { acento: "b" }, modo: "editor" }, 2);
    expect(otro).not.toBe(uno);
    expect(otro.tema.acento).toBe("b");
  });
});

describe("mismoBloque", () => {
  const b: Bloque = { id: "b1", tipo: "barras", posicion: { col: 0, fila: 0, ancho: 6, alto: 4 }, consulta: null, aspecto: {}, interaccion: {}, animacion: {} };
  it("otro objeto con las mismas partes y la misma posición es el mismo bloque", () => {
    expect(mismoBloque(b, { ...b, posicion: { ...b.posicion } })).toBe(true);
  });
  it("el dibujo es el mismo si solo cambió de lugar, y otro si cambió de tamaño", () => {
    expect(mismoDibujo(b, { ...b, posicion: { ...b.posicion, col: 6, fila: 9 } })).toBe(true);
    expect(mismoDibujo(b, { ...b, posicion: { ...b.posicion, ancho: 3 } })).toBe(false);
    expect(mismoDibujo(b, { ...b, aspecto: { titulo: "x" } })).toBe(false);
  });
  it("cambia con la posición, el tipo o el aspecto", () => {
    expect(mismoBloque(b, { ...b, posicion: { ...b.posicion, fila: 1 } })).toBe(false);
    expect(mismoBloque(b, { ...b, tipo: "dona" })).toBe(false);
    expect(mismoBloque(b, { ...b, aspecto: { titulo: "x" } })).toBe(false);
  });
});
