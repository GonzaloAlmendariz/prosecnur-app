import { describe, expect, it } from "vitest";
import {
  ALTO_DEL_MAPA,
  ANCHO_DEL_MAPA,
  barraDeEscala,
  cajaDeAnillos,
  caminoDeAnillos,
  conZoom,
  desplazar,
  encuadrar,
  proyectar,
  radioDeBurbuja,
  tonoRelativo,
  ZOOM_INICIAL,
  ZOOM_MAXIMO,
  zoomEn,
} from "./proyeccion";

// Vista real de acnur_acg (seis distritos de Lima, con el margen del motor).
const VISTA = [-77.21, -12.27, -76.8, -11.86] as const;

describe("proyección", () => {
  it("encuadra la vista centrada en el lienzo sin deformar, con el norte arriba", () => {
    const p = proyectar(VISTA);
    expect(p.x((VISTA[0] + VISTA[2]) / 2)).toBeCloseTo(ANCHO_DEL_MAPA / 2, 6);
    expect(p.y((VISTA[1] + VISTA[3]) / 2)).toBeCloseTo(ALTO_DEL_MAPA / 2, 6);
    expect(p.y(-11.9)).toBeLessThan(p.y(-12.2));
    // Un grado de longitud mide menos que uno de latitud a 12 grados sur: cos(12°).
    const dx = p.x(-77) - p.x(-77.1);
    const dy = p.y(-12.1) - p.y(-12);
    expect(dx / dy).toBeCloseTo(Math.cos((12.065 * Math.PI) / 180), 3);
  });

  it("escribe el camino de cada anillo cerrado y calcula la caja", () => {
    const p = proyectar(VISTA);
    const anillo = [-77, -12, -76.9, -12, -76.9, -12.1];
    expect(caminoDeAnillos([anillo], p)).toMatch(/^M[\d.]+ [\d.]+L[\d.]+ [\d.]+L[\d.]+ [\d.]+Z$/);
    expect(caminoDeAnillos([anillo, anillo], p).split("Z")).toHaveLength(3);
    expect(cajaDeAnillos([anillo])).toEqual([-77, -12.1, -76.9, -12]);
    expect(cajaDeAnillos([])).toBeNull();
  });

  it("la barra de escala es un largo redondo que no pasa de un cuarto del lienzo y se acorta con el zoom", () => {
    const p = proyectar(VISTA);
    const b = barraDeEscala(p);
    expect([1, 2, 5, 10, 20, 50]).toContain(b.km);
    expect(b.largo).toBeLessThanOrEqual(ANCHO_DEL_MAPA / 4 + 1e-9);
    expect(barraDeEscala(p, 4).km).toBeLessThan(b.km);
  });
});

describe("zoom y desplazamiento", () => {
  it("acercar deja quieto el punto del puntero y no pasa del máximo ni baja de 1", () => {
    const z = zoomEn(ZOOM_INICIAL, 2, 300, 225);
    expect(z.k).toBe(2);
    expect(conZoom(z, 300, 225)).toEqual({ x: 300, y: 225 });
    expect(zoomEn(z, 100, 0, 0).k).toBe(ZOOM_MAXIMO);
    expect(zoomEn(z, 0.01, 0, 0)).toEqual(ZOOM_INICIAL);
  });

  it("desplazar no deja ver vacío fuera del mapa", () => {
    const z = zoomEn(ZOOM_INICIAL, 2, 0, 0);
    expect(desplazar(z, 500, 500)).toEqual({ k: 2, tx: 0, ty: 0 });
    expect(desplazar(z, -5000, -5000)).toEqual({ k: 2, tx: -ANCHO_DEL_MAPA, ty: -ALTO_DEL_MAPA });
    expect(desplazar(ZOOM_INICIAL, 30, 30)).toEqual(ZOOM_INICIAL);
  });

  it("encuadrar un área chica la acerca y la centra", () => {
    const z = encuadrar({ x0: 100, y0: 100, x1: 160, y1: 140 });
    expect(z.k).toBeGreaterThan(2);
    const c = conZoom(z, 130, 120);
    expect(c.x).toBeCloseTo(ANCHO_DEL_MAPA / 2, 0);
    expect(c.y).toBeCloseTo(ALTO_DEL_MAPA / 2, 0);
  });
});

describe("tono y burbujas", () => {
  it("el tono va del menor al mayor publicados; con un solo valor, el tono pleno", () => {
    expect(tonoRelativo(0.515, 0.515, 0.617)).toBe(0);
    expect(tonoRelativo(0.617, 0.515, 0.617)).toBe(1);
    expect(tonoRelativo(0.5, 0.5, 0.5)).toBe(1);
  });

  it("el área de la burbuja es proporcional al valor", () => {
    const r1 = radioDeBurbuja(100, 400);
    const r2 = radioDeBurbuja(400, 400);
    expect((r2 / r1) ** 2).toBeCloseTo(4, 6);
    expect(radioDeBurbuja(0, 400)).toBe(0);
    expect(radioDeBurbuja(10, 0)).toBe(0);
  });
});
