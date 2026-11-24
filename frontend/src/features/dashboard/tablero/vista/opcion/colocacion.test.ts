/**
 * Dónde se abre el menú de una opción: debajo; si no cabe, encima, a la derecha o a la izquierda; si no entra entero
 * en ninguno, el lado con más sitio y su lista se desplaza. Nunca tapa la opción pulsada ni sale del escenario.
 */
import { describe, expect, it } from "vitest";
import { colocarMenu, HUECO_DEL_MENU, MARGEN_DEL_MENU, sePisanRects, unirRects, type Rect } from "./colocacion";

const ESCENARIO: Rect = { left: 0, top: 0, right: 1000, bottom: 560 };
const rect = (left: number, top: number, w: number, h: number): Rect => ({ left, top, right: left + w, bottom: top + h });
const menuEn = (c: ReturnType<typeof colocarMenu>, w: number, h: number): Rect => rect(c.x, c.y, w, c.altoMaximo === null ? h : Math.min(h, c.altoMaximo));
const dentro = (a: Rect, b: Rect) => a.left >= b.left && a.top >= b.top && a.right <= b.right && a.bottom <= b.bottom;

describe("colocar el menú de una opción", () => {
  it("debajo de la opción si cabe, con la flecha hacia el punto pulsado", () => {
    const ancla = rect(100, 60, 400, 30);
    const c = colocarMenu(ancla, ESCENARIO, 276, 300, { x: 220, y: 75 });
    expect(c.lado).toBe("abajo");
    expect(c.y).toBe(ancla.bottom + HUECO_DEL_MENU);
    expect(c.flecha).toBe(220 - c.x - 6);
    expect(sePisanRects(menuEn(c, 276, 300), ancla)).toBe(false);
  });

  it("encima si debajo no cabe", () => {
    const ancla = rect(100, 420, 400, 30);
    const c = colocarMenu(ancla, ESCENARIO, 276, 300, null);
    expect(c.lado).toBe("arriba");
    expect(c.y + 300).toBe(ancla.top - HUECO_DEL_MENU);
    expect(sePisanRects(menuEn(c, 276, 300), ancla)).toBe(false);
  });

  it("a la derecha si no cabe ni debajo ni encima", () => {
    const ancla = rect(40, 200, 300, 160);
    const c = colocarMenu(ancla, ESCENARIO, 276, 330, null);
    expect(c.lado).toBe("derecha");
    expect(c.x).toBe(ancla.right + HUECO_DEL_MENU);
    expect(dentro(menuEn(c, 276, 330), ESCENARIO)).toBe(true);
  });

  it("a la izquierda si a la derecha tampoco cabe", () => {
    const ancla = rect(650, 200, 300, 160);
    const c = colocarMenu(ancla, ESCENARIO, 276, 330, null);
    expect(c.lado).toBe("izquierda");
    expect(c.x + 276).toBe(ancla.left - HUECO_DEL_MENU);
    expect(sePisanRects(menuEn(c, 276, 330), ancla)).toBe(false);
  });

  it("si no entra entero en ningún lado, toma el de más sitio y la lista se desplaza dentro", () => {
    // Escenario compacto (1024 x 600 en pantalla): el menú mide 366 px y no entra entero.
    const chico: Rect = { left: 0, top: 0, right: 693, bottom: 390 };
    const ancla = rect(40, 120, 600, 24);
    const c = colocarMenu(ancla, chico, 276, 366, { x: 300, y: 130 });
    expect(c.lado).toBe("abajo");
    expect(c.altoMaximo).toBe(390 - MARGEN_DEL_MENU - (ancla.bottom + HUECO_DEL_MENU));
    expect(sePisanRects(menuEn(c, 276, 366), ancla)).toBe(false);
    expect(dentro(menuEn(c, 276, 366), chico)).toBe(true);
  });

  it("une las formas de la opción (rótulo, barra y cifra) en un solo rectángulo", () => {
    expect(unirRects([rect(10, 10, 100, 20), rect(130, 12, 200, 16), rect(0, 0, 0, 0)])).toEqual({ left: 10, top: 10, right: 330, bottom: 30 });
  });
});
