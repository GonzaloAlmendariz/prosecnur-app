// Zoom del Mapa de lógica anclado a un punto. Mata: el zoom que agranda desde la esquina y lleva a otro sitio.
import { describe, expect, it, test } from "vitest";
import { ZOOM_MAXIMO, ZOOM_LEGIBLE, ZOOM_LECTURA, zoomAnclado, accionRueda, encuadreInicial, PASO_MAXIMO_RUEDA } from "./camara";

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

describe("encuadre al abrir (hallazgo 5)", () => {
  test("una fila larga de secciones abre al zoom legible, desde su comienzo", () => {
    const cam = encuadreInicial({ x: 0, y: 0, ancho: 4200, alto: 300 }, { ancho: 960, alto: 700 });
    // Abre a tamaño de lectura, con el comienzo a la izquierda y la fila arriba, bajo la barra flotante.
    expect(cam.zoom).toBe(1);
    expect(cam.pan.x).toBe(32);
    expect(cam.pan.y).toBe(72);
  });

  test("un mapa chico no se agranda más del 100 % y queda centrado", () => {
    const cam = encuadreInicial({ x: 0, y: 0, ancho: 400, alto: 200 }, { ancho: 960, alto: 700 });
    expect(cam.zoom).toBe(1);
    expect(cam.pan.x).toBeCloseTo(32 + (896 - 400) / 2);
  });

  test("un mapa mediano entra entero si no baja del zoom de lectura", () => {
    const cam = encuadreInicial({ x: 0, y: 0, ancho: 1000, alto: 300 }, { ancho: 960, alto: 700 });
    expect(cam.zoom).toBeCloseTo(896 / 1000);
    expect(cam.zoom).toBeGreaterThanOrEqual(ZOOM_LECTURA);
  });

  test("un mapa que solo entra bajo el zoom de lectura abre a 100 % recorrible", () => {
    const cam = encuadreInicial({ x: 0, y: 0, ancho: 1400, alto: 300 }, { ancho: 960, alto: 700 });
    expect(cam.zoom).toBe(1);
    expect(cam.pan.x).toBe(32);
  });

  test("un mapa muy alto baja hasta entrar de alto, nunca bajo el zoom legible", () => {
    const cam = encuadreInicial({ x: 0, y: 0, ancho: 3000, alto: 2000 }, { ancho: 960, alto: 700 });
    expect(cam.zoom).toBe(ZOOM_LEGIBLE);
  });
});

describe("encuadre con las aristas", () => {
  test("el alto de un trazo cuenta los codos y los arcos", async () => {
    const { altoDeTrazo, cajaConAristas } = await import("./camara");
    expect(altoDeTrazo("M 10 80 L 10 20 A 6 6 0 0 1 16 14 L 200 14 L 200 80")).toEqual({ y0: 14, y1: 80 });
    expect(cajaConAristas({ x: 0, y: 40, ancho: 300, alto: 90 }, ["M 10 80 L 10 14 L 200 14"])).toEqual({ x: 0, y: 14, ancho: 300, alto: 116 });
    expect(cajaConAristas({ x: 0, y: 40, ancho: 300, alto: 90 }, [])).toEqual({ x: 0, y: 40, ancho: 300, alto: 90 });
  });
});
