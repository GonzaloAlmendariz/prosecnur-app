import { describe, expect, it } from "vitest";
import { cambiosDelRango, direccionPorTecla, leerRangoPegado } from "./tecladoHoja";

const tecla = (key: string, extra: Partial<{ shiftKey: boolean; altKey: boolean; metaKey: boolean; ctrlKey: boolean }> = {}) =>
  ({ key, shiftKey: false, altKey: false, metaKey: false, ctrlKey: false, ...extra });
const cursor = (texto: string, desde: number, hasta = desde, multilinea = false) => ({ texto, desde, hasta, multilinea });

describe("direccionPorTecla", () => {
  it("Enter baja, Shift+Enter sube en una línea y escribe salto en varias", () => {
    expect(direccionPorTecla(tecla("Enter"), cursor("abc", 1))).toBe("abajo");
    expect(direccionPorTecla(tecla("Enter", { shiftKey: true }), cursor("abc", 1))).toBe("arriba");
    expect(direccionPorTecla(tecla("Enter", { shiftKey: true }), cursor("abc", 1, 1, true))).toBeNull();
    expect(direccionPorTecla(tecla("Enter", { altKey: true }), cursor("abc", 1))).toBeNull();
  });
  it("Tab va a la derecha y Shift+Tab a la izquierda", () => {
    expect(direccionPorTecla(tecla("Tab"), cursor("abc", 1))).toBe("derecha");
    expect(direccionPorTecla(tecla("Tab", { shiftKey: true }), cursor("abc", 1))).toBe("izquierda");
  });
  it("las flechas laterales salen solo desde el borde y sin selección", () => {
    expect(direccionPorTecla(tecla("ArrowLeft"), cursor("abc", 0))).toBe("izquierda");
    expect(direccionPorTecla(tecla("ArrowLeft"), cursor("abc", 1))).toBeNull();
    expect(direccionPorTecla(tecla("ArrowRight"), cursor("abc", 3))).toBe("derecha");
    expect(direccionPorTecla(tecla("ArrowRight"), cursor("abc", 0, 3))).toBeNull();
  });
  it("en varias líneas, arriba y abajo salen solo desde la primera y la última línea", () => {
    const t = "uno\ndos";
    expect(direccionPorTecla(tecla("ArrowUp"), cursor(t, 2, 2, true))).toBe("arriba");
    expect(direccionPorTecla(tecla("ArrowUp"), cursor(t, 5, 5, true))).toBeNull();
    expect(direccionPorTecla(tecla("ArrowDown"), cursor(t, 5, 5, true))).toBe("abajo");
    expect(direccionPorTecla(tecla("ArrowDown"), cursor(t, 2, 2, true))).toBeNull();
    expect(direccionPorTecla(tecla("ArrowDown"), cursor("abc", 1))).toBe("abajo");
  });
});

describe("leerRangoPegado", () => {
  it("una sola celda no es rango, con o sin salto final", () => {
    expect(leerRangoPegado("hola")).toBeNull();
    expect(leerRangoPegado("hola\r\n")).toBeNull();
  });
  it("lee filas y columnas de Excel", () => {
    expect(leerRangoPegado("a\tb\r\nc\td\r\n")).toEqual([["a", "b"], ["c", "d"]]);
    expect(leerRangoPegado("uno\ndos\n")).toEqual([["uno"], ["dos"]]);
  });
  it("respeta celdas entre comillas con saltos y comillas dobles", () => {
    expect(leerRangoPegado("\"línea 1\nlínea 2\"\tx\n\"dijo \"\"sí\"\"\"\ty\n")).toEqual([["línea 1\nlínea 2", "x"], ["dijo \"sí\"", "y"]]);
  });
  it("conserva celdas vacías", () => {
    expect(leerRangoPegado("a\t\tc\n")).toEqual([["a", "", "c"]]);
  });
});

describe("cambiosDelRango", () => {
  it("reparte desde la celda elegida y cuenta lo que no cabe", () => {
    const { cambios, omitidas } = cambiosDelRango([["1", "2", "3"], ["4", "5", "6"]], 7, "name", ["type", "name", "label"]);
    expect(cambios).toEqual([
      { fila: 7, columna: "name", valor: "1" },
      { fila: 7, columna: "label", valor: "2" },
      { fila: 8, columna: "name", valor: "4" },
      { fila: 8, columna: "label", valor: "5" },
    ]);
    expect(omitidas).toBe(2);
  });
});
