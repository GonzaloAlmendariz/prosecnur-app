// Zoom del Mapa de lógica anclado a un punto. Mata: el zoom que agranda desde la esquina y lleva a otro sitio.
import { describe, expect, it, test } from "vitest";
import { ZOOM_MAXIMO, zoomAnclado, accionRueda, PASO_MAXIMO_RUEDA } from "./camara";

describe("zoom anclado", () => {
  it("el lugar del mapa bajo el cursor no se mueve", () => {
    const cam = { zoom: 1, pan: { x: -200, y: 50 } };
    const cursor = { x: 400, y: 300 };
    const mundo = { x: (cursor.x - cam.pan.x) / cam.zoom, y: (cursor.y - cam.pan.y) / cam.zoom };
    const nueva = zoomAnclado(cam, 1.5, cursor);
    expect(nueva.zoom).toBe(1.5);
    expect(mundo.x * nueva.zoom + nueva.pan.x).toBeCloseTo(cursor.x);
    expect(mundo.y * nueva.zoom + nueva.pan.y).toBeCloseTo(cursor.y);
  });

  it("respeta el tope y, en el tope, no mueve la vista", () => {
    const cam = { zoom: ZOOM_MAXIMO, pan: { x: 10, y: 20 } };
    expect(zoomAnclado(cam, 9, { x: 300, y: 300 })).toEqual(cam);
  });
});

describe("rueda sobre el Mapa (M4, capacitación 2026-12-03)", () => {
  const ev = (o: Partial<{ ctrlKey: boolean; metaKey: boolean; deltaMode: number; deltaY: number }>) =>
    ({ ctrlKey: false, metaKey: false, deltaMode: 0, deltaY: 0, ...o });
  test("dos dedos en el trackpad desplazan", () => {
    expect(accionRueda(ev({ deltaY: 30 }))).toEqual({ tipo: "pan" });
  });
  test("Ctrl o ⌘ con la rueda acercan y alejan", () => {
    expect(accionRueda(ev({ ctrlKey: true, deltaY: -100 }))).toEqual({ tipo: "zoom", factor: 1 + PASO_MAXIMO_RUEDA });
    expect(accionRueda(ev({ metaKey: true, deltaY: 100 }))).toEqual({ tipo: "zoom", factor: 1 - PASO_MAXIMO_RUEDA });
  });
  test("el pellizco conserva su paso fino", () => {
    const a = accionRueda(ev({ ctrlKey: true, deltaY: -4 }));
    expect(a.tipo).toBe("zoom");
    expect(a.tipo === "zoom" ? a.factor : 0).toBeCloseTo(1.02);
  });
  test("la rueda discreta (por líneas) acerca", () => {
    expect(accionRueda(ev({ deltaMode: 1, deltaY: -3 })).tipo).toBe("zoom");
  });
});
