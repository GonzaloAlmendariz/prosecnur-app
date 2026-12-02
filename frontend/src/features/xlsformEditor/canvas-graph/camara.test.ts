// Zoom del Mapa de lógica anclado a un punto. Mata: el zoom que agranda desde la esquina y lleva a otro sitio.
import { describe, expect, it } from "vitest";
import { ZOOM_MAXIMO, zoomAnclado } from "./camara";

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
