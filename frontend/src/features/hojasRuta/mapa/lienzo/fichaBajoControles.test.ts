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

describe("Selección a 1024 con el cajón abierto: todo distrito con su punto a la vista tiene ficha (Z16 b)", () => {
  // Medido en acnur_acg (15 nov 2026): lienzo de 490 x 439, franja libre hasta 175, mapa visto hasta 217. Chorrillos y
  // San Juan de Miraflores quedan bajo el cajón; los otros cuatro tienen el punto a la vista.
  const seis = [
    { ubigeo: "150103", nombre: "Ate", x: 311, y: 212, tono: "#000" },
    { ubigeo: "150108", nombre: "Chorrillos", x: 194, y: 369, tono: "#000" },
    { ubigeo: "150117", nombre: "Los Olivos", x: 126, y: 137, tono: "#000" },
    { ubigeo: "150132", nombre: "San Juan de Lurigancho", x: 238, y: 121, tono: "#000" },
    { ubigeo: "150133", nombre: "San Juan de Miraflores", x: 237, y: 332, tono: "#000" },
    { ubigeo: "150135", nombre: "San Martín de Porres", x: 114, y: 160, tono: "#000" },
  ];
  const lienzo = (): UtilLienzo => ({ ...util(175, 217), tamano: { w: 490, h: 439 } }) as unknown as UtilLienzo;
  const seTocan = (a: { x: number; y: number; w: number; h: number }, b: typeof a) =>
    Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h;

  it("cuatro fichas, sin choques, dentro de la franja libre y del ancho del lienzo", () => {
    const fichas = dibujarRotulosDistrito(ctxFalso(), lienzo(), seis);
    expect(fichas).toHaveLength(4);
    for (const [i, a] of fichas.entries()) {
      expect(a.y - a.h / 2).toBeGreaterThanOrEqual(52);
      expect(a.y + a.h / 2).toBeLessThanOrEqual(175);
      expect(a.x - a.w / 2).toBeGreaterThanOrEqual(0);
      expect(a.x + a.w / 2).toBeLessThanOrEqual(490);
      for (const b of fichas.slice(i + 1)) expect(seTocan(a, b)).toBe(false);
    }
  });
});

describe("la ficha que no cabe arriba ni abajo de su punto busca sitio al costado (Z16 b)", () => {
  // Franja libre de 52 a 120 (68 px): dos fichas compactas en vertical, la tercera sólo cabe corrida a un lado.
  const tres = [
    { ubigeo: "a", nombre: "San Juan de Lurigancho", x: 250, y: 80, tono: "#000" },
    { ubigeo: "b", nombre: "Comas", x: 250, y: 96, tono: "#000" },
    { ubigeo: "c", nombre: "San Martín de Porres", x: 250, y: 112, tono: "#000" },
  ];
  it("las tres tienen ficha y la rescatada no tapa ningún punto", () => {
    const fichas = dibujarRotulosDistrito(ctxFalso(), util(120, 160), tres);
    expect(fichas).toHaveLength(3);
    const tapan = fichas.filter((f) => tres.filter((t) => Math.abs(t.x - f.x) * 2 < f.w && Math.abs(t.y - f.y) * 2 < f.h).length > 0);
    expect(tapan.length).toBeLessThan(3);
  });
});
