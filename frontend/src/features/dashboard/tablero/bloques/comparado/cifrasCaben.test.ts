/**
 * La cifra comparada no desborda su tarjeta: las cifras se ajustan al alto y al ancho de su caja (contenedor de tamaño,
 * `clamp` sobre `cqh`/`cqw`, con piso y tope) y, si ni con el piso caben, la regla de formas pasa a la lista, una barra
 * corta por grupo. Antes, con 180 px de tarjeta, las cifras medían 63 px de alto y salían cortadas por el borde.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ALTO_MINIMO_DE_CIFRAS, automatica, causaDe, type ContextoDeForma } from "../../escenas/formaComparada";

const css = readFileSync(new URL("./cifras.css", import.meta.url), "utf8");
const regla = (selector: string): string => {
  const i = css.indexOf(`${selector} {`);
  return i < 0 ? "" : css.slice(i, css.indexOf("}", i));
};
const lugar = (tipo: ContextoDeForma["tipo"], g: number, h: number): ContextoDeForma => ({ tipo, g, k: 1, w: 600, h, letras: Array<number>(g).fill(6) });

describe("cifra comparada en su tarjeta", () => {
  it("la caja de las cifras es contenedor de tamaño y las cifras se miden contra su alto y su ancho, con tope", () => {
    expect(regla(".tb-cifras-grupo")).toMatch(/container-type:\s*size/);
    expect(regla(".tb-cifras-grupo-num")).toMatch(/font-size:\s*clamp\([^;]*cqh[^;]*cqw[^;]*2\.6 \* var\(--pulso-type-display-size\)\)\)/);
    expect(regla(".tb-cifras-grupo-total-num")).toMatch(/font-size:\s*clamp\([^;]*cqh/);
    // Nada recorta la caja: lo que no cabe cambia de forma, no se esconde.
    expect(regla(".tb-cifras-grupo")).not.toMatch(/overflow:\s*hidden/);
  });

  it("por debajo del alto mínimo la cifra pasa a la lista; desde él, cifras", () => {
    for (const tipo of ["cifra", "hallazgo", "promedio", "media"] as const) {
      expect(automatica(lugar(tipo, 2, ALTO_MINIMO_DE_CIFRAS - 20)).forma).toBe("lista");
      expect(automatica(lugar(tipo, 2, ALTO_MINIMO_DE_CIFRAS)).forma).toBe("cifras");
    }
    expect(causaDe("cifras", lugar("cifra", 2, 180))).toBe("No caben en este alto.");
    expect(causaDe("cifras", lugar("cifra", 2, 400))).toBeNull();
  });
});
