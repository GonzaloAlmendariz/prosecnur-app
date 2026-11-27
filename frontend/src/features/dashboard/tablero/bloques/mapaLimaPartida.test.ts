/**
 * Lima partida en un mapa por departamento (ítem 23 del tablero): Lima Metropolitana y el resto de Lima van siempre al
 * recuadro de ampliación, con el Callao que las rodea; y ningún rótulo del mapa recorta su nombre.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { piezasAlRecuadro, recuadroDeAmpliacion, type Caja } from "./mapaEncuadre";

// Lienzo de 600 por 450 unidades dibujado a 400 px: 1.5 unidades por px. Cajas a la escala de un mapa del Perú.
const U = 1.5;
const LIENZO = { w: 600, h: 450 };
const LIMA_METROPOLITANA: Caja = { x0: 250, y0: 300, x1: 268, y1: 322 };
const LIMA_PROVINCIAS: Caja = { x0: 225, y0: 270, x1: 300, y1: 360 };
const CALLAO: Caja = { x0: 247, y0: 310, x1: 252, y1: 316 };
const AREQUIPA: Caja = { x0: 330, y0: 380, x1: 420, y1: 440 };
const libre = () => 0;

describe("recuadro con un departamento partido", () => {
  it("las piezas van al recuadro si alguna no se lee en el mapa; grandes, no", () => {
    const piezas = [{ ubigeo: "1501", caja: LIMA_METROPOLITANA }, { ubigeo: "15", caja: LIMA_PROVINCIAS }];
    expect(piezasAlRecuadro(piezas, U).map((p) => p.ubigeo)).toEqual(["1501", "15"]);
    // En un mapa de Lima sola las dos piezas se ven grandes: no piden recuadro.
    expect(piezasAlRecuadro(piezas, 0.2)).toEqual([]);
  });

  it("la zona cubre Lima Metropolitana, el resto de Lima y el Callao, aunque el Callao sea la única diminuta", () => {
    const r = recuadroDeAmpliacion([CALLAO], libre, LIENZO, 30, U, null, null, false, [LIMA_METROPOLITANA, LIMA_PROVINCIAS]);
    expect(r).not.toBeNull();
    if (!r) return;
    for (const c of [LIMA_METROPOLITANA, LIMA_PROVINCIAS, CALLAO]) {
      expect(c.x0 >= r.zona.x0 && c.x1 <= r.zona.x1 && c.y0 >= r.zona.y0 && c.y1 <= r.zona.y1).toBe(true);
    }
    // Amplía: el marco es más grande que la zona y no la tapa.
    expect(r.k).toBeGreaterThan(1);
    const pisa = r.marco.x0 < r.zona.x1 && r.marco.x1 > r.zona.x0 && r.marco.y0 < r.zona.y1 && r.marco.y1 > r.zona.y0;
    expect(pisa).toBe(false);
  });

  it("una diminuta lejana no arrastra la zona del departamento partido", () => {
    const lejos: Caja = { x0: 500, y0: 40, x1: 505, y1: 45 };
    const r = recuadroDeAmpliacion([CALLAO, lejos], libre, LIENZO, 30, U, null, null, false, [LIMA_METROPOLITANA, LIMA_PROVINCIAS]);
    expect(r && r.zona.x1 < lejos.x0).toBe(true);
    expect(r && r.zona.x1 < AREQUIPA.x1).toBe(true);
  });

  it("sin piezas, una sola diminuta sigue sin recuadro", () => {
    expect(recuadroDeAmpliacion([CALLAO], libre, LIENZO, 30, U)).toBeNull();
  });
});

describe("rótulos del mapa", () => {
  it("el nombre se parte en líneas y no se recorta con puntos suspensivos", () => {
    const css = readFileSync(new URL("./bloques.css", import.meta.url), "utf8");
    const regla = css.match(/\.tb-mapa-rot > b \{[^}]*\}/)?.[0] ?? "";
    expect(regla).not.toBe("");
    expect(regla).not.toMatch(/overflow:\s*hidden|line-clamp|text-overflow|nowrap/);
  });
});
