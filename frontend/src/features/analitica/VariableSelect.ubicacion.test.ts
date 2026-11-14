// X3 H6 (QA de la oleada 2): la lista del selector de Cruces se cortaba 62 px por el fondo del panel y medía lo mismo que
// el disparador (262 px). La ubicación sale ahora del viewport, no del panel.
import { describe, expect, it } from "vitest";
import { ubicarDesplegable } from "./VariableSelect";

const rect = (top: number, left: number, width: number, height = 36) => ({ top, bottom: top + height, left, right: left + width, width });

describe("ubicación de la lista del selector de variables", () => {
  it("en la columna lateral a 1366 abre abajo con la lista entera y 320 px de ancho, sin salirse por la derecha", () => {
    const u = ubicarDesplegable(rect(316, 1103, 212), 1366, 768);
    expect(u.abajo).toBe(true);
    expect(u.top).toBe(356);
    expect(u.altoLista).toBe(260);
    expect(u.width).toBe(320);
    expect(u.left + u.width).toBeLessThanOrEqual(1366 - 10);
  });

  it("cerca del fondo vuelca hacia arriba y limita el alto al espacio visible", () => {
    const u = ubicarDesplegable(rect(520, 100, 400), 1024, 600);
    expect(u.abajo).toBe(false);
    expect(u.bottom).toBe(600 - 520 + 4);
    expect(u.altoLista).toBe(260);
    const corto = ubicarDesplegable(rect(200, 100, 400), 1024, 300);
    expect(corto.abajo).toBe(false);
    expect(corto.altoLista).toBe(200 - 4 - 10 - 40);
  });

  it("con poco espacio en los dos lados elige el mayor y no promete más alto del que hay", () => {
    const u = ubicarDesplegable(rect(100, 10, 300), 800, 260);
    expect(u.abajo).toBe(true);
    expect(u.altoLista).toBe(260 - 136 - 4 - 10 - 40);
  });
});
