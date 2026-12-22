// Color del título de las láminas (2026-12-21): se guarda en presets.base y "Del formato" vuelve al del formato aplicado,
// no al color de fábrica del motor.
import { describe, expect, it } from "vitest";
import { colorTituloDelPlan, colorTituloPropio, conColorTitulo, sinColorTitulo } from "./modeloTituloLamina";

describe("modeloTituloLamina", () => {
  it("guarda el color en presets.base sin tocar lo demás", () => {
    const p = conColorTitulo({ base: { decimales: 1 }, barras: { x: 1 } }, "#ab12cd");
    expect(p.base).toEqual({ decimales: 1, color_titulo_slide: "#AB12CD" });
    expect(p.barras).toEqual({ x: 1 });
    expect(colorTituloDelPlan(p)).toBe("#AB12CD");
  });

  it("es propio solo si difiere del formato aplicado", () => {
    const formato = { base: { color_titulo_slide: "#CA5651" } };
    expect(colorTituloPropio({ base: { color_titulo_slide: "#ca5651" } }, formato)).toBe(false);
    expect(colorTituloPropio({ base: { color_titulo_slide: "#081F5C" } }, formato)).toBe(true);
    expect(colorTituloPropio({ base: { color_titulo_slide: "#081F5C" } }, undefined)).toBe(true);
    expect(colorTituloPropio({}, formato)).toBe(false);
  });

  it("Del formato restituye el color del formato aplicado o lo quita sin formato", () => {
    const propio = { base: { color_titulo_slide: "#081F5C", decimales: 0 } };
    expect(sinColorTitulo(propio, { base: { color_titulo_slide: "#CA5651" } }).base).toEqual({ color_titulo_slide: "#CA5651", decimales: 0 });
    expect(sinColorTitulo(propio, undefined).base).toEqual({ decimales: 0 });
  });
});
