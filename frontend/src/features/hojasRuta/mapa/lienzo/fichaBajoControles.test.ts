import { describe, expect, it } from "vitest";
import { dibujarRotulosDistrito } from "./capas";
import type { UtilLienzo } from "./LienzoMapa";
import { bordeVistoAbajo } from "./zonaLibre";

/** Contexto de Canvas mínimo: mide cada carácter a 7 px y descarta el dibujo. */
function ctxFalso(): CanvasRenderingContext2D {
  const base: Record<string, unknown> = { measureText: (t: string) => ({ width: t.length * 7 }) };
  return new Proxy(base, {
    get: (obj, clave: string) => (clave in obj ? obj[clave] : () => undefined),
    set: (obj, clave: string, valor) => {
      obj[clave] = valor;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

function util(libreAbajo: number, vistoAbajo: number | undefined): UtilLienzo {
  return {
    tamano: { w: 500, h: 400 },
    colores: { texto: "#111", suave: "#666", fondo: "#fff" },
    aPantalla: (x: number, y: number) => [x, y],
    libreAbajo,
    vistoAbajo,
  } as unknown as UtilLienzo;
}

describe("ficha de un distrito con su punto a la altura de la escala y el zoom (Z9)", () => {
  // 1024 con el cajón abierto: el pie empieza en 150 y termina en 186; el cajón tapa desde 194.
  const libre = 142;
  const ate = { ubigeo: "150103", nombre: "Ate", detalle: "25 rutas", x: 420, y: 170, tono: "#000" };

  it("sube a la zona libre en lugar de desaparecer", () => {
    const [ficha] = dibujarRotulosDistrito(ctxFalso(), util(libre, 186), [ate]);
    expect(ficha).toBeDefined();
    expect(ficha.y + ficha.h / 2).toBeLessThanOrEqual(libre);
  });

  it("sin el borde visto, como antes: el punto bajo los controles no lleva ficha", () => {
    expect(dibujarRotulosDistrito(ctxFalso(), util(libre, undefined), [ate])).toEqual([]);
  });

  it("el distrito que el cajón tapa sigue sin ficha", () => {
    expect(dibujarRotulosDistrito(ctxFalso(), util(libre, 186), [{ ...ate, y: 260 }])).toEqual([]);
  });

  it("el borde visto es la base más baja de los controles, sin pasar del lienzo", () => {
    expect(bordeVistoAbajo(400, [186, 120, null])).toBe(186);
    expect(bordeVistoAbajo(400, [])).toBe(400);
    expect(bordeVistoAbajo(400, [520])).toBe(400);
  });
});

describe("franja libre corta: todas las fichas, sin el detalle si hace falta (Z9)", () => {
  // Franja de 90 px (52 a 142), distritos pegados al borde izquierdo: con detalle (38 px) caben dos fichas; sin él (22 px), tres.
  const juntos = [
    { ubigeo: "a", nombre: "Ate", detalle: "25 rutas", x: 60, y: 120, tono: "#000" },
    { ubigeo: "b", nombre: "Comas", detalle: "25 rutas", x: 60, y: 122, tono: "#000" },
    { ubigeo: "c", nombre: "Lince", detalle: "25 rutas", x: 60, y: 124, tono: "#000" },
  ];
  it("ningún distrito a la vista se queda sin ficha", () => {
    const fichas = dibujarRotulosDistrito(ctxFalso(), util(142, 186), juntos);
    expect(fichas).toHaveLength(3);
    for (const f of fichas) expect(f.h).toBe(22);
  });
  it("con espacio, conservan el detalle", () => {
    const sueltos = juntos.map((j, i) => ({ ...j, x: 80 + i * 150 }));
    const fichas = dibujarRotulosDistrito(ctxFalso(), util(142, 186), sueltos);
    expect(fichas).toHaveLength(3);
    for (const f of fichas) expect(f.h).toBe(38);
  });
});
