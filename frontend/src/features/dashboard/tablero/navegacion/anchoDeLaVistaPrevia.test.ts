import { describe, expect, it } from "vitest";

import { columnasDelAncho, PIXELES_DEL_ANCHO } from "./anchoDeLaVistaPrevia";
import { ANCHO_TABLETA, ANCHO_TELEFONO } from "./useAnchoDelTablero";

describe("ancho de la Vista previa (E16)", () => {
  it("escritorio usa las columnas de la ventana", () => {
    expect(columnasDelAncho("escritorio", 12)).toBe(12);
    expect(columnasDelAncho("escritorio", 6)).toBe(6);
  });

  it("tableta y teléfono reacomodan la rejilla con la regla del lector publicado", () => {
    expect(columnasDelAncho("tableta", 12)).toBe(6);
    expect(columnasDelAncho("telefono", 12)).toBe(1);
  });

  it("un ancho elegido nunca da más columnas que la ventana", () => {
    expect(columnasDelAncho("tableta", 1)).toBe(1);
  });

  it("los anchos de tableta y teléfono caen en su régimen de columnas", () => {
    const tableta = PIXELES_DEL_ANCHO.tableta!;
    const telefono = PIXELES_DEL_ANCHO.telefono!;
    expect(tableta).toBeLessThan(ANCHO_TABLETA);
    expect(tableta).toBeGreaterThanOrEqual(ANCHO_TELEFONO);
    expect(telefono).toBeLessThan(ANCHO_TELEFONO);
  });
});
