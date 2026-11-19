import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

import { escalaBarra } from "./universidad/shared/graficos/escalaBarra";

/**
 * Las barras de Cálculo de muestra se dibujan con transform (M2, 19 nov 2026). Una hoja del módulo no vuelve
 * a animar `width`, `height`, `left` ni `right`. Las excepciones se listan por hoja con su número exacto y su
 * motivo: ni crecen ni quedan guardadas cuando una se arregla.
 */

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const ANIMA_LAYOUT = /\b(width|height|left|right)\b/;

const EXCEPCIONES: Record<string, { n: number; motivo: string }> = {
  "calcMuestra.css": {
    n: 1,
    motivo: "el plegado de un bloque (max-height con padding): no es una barra de proporción",
  },
  "motor/pestanas/cobertura.css": {
    n: 1,
    motivo: "dos segmentos contiguos (incluidos y fuera) que suman el 100 % de su carril: escalar uno no empuja al otro",
  },
  "universidad/shared/graficos/graficos.css": {
    n: 1,
    motivo: "barra apilada de composición, segmentos contiguos con separador de 1.5 px que deben sumar 100 %",
  },
  "universidad/definicion/historicoEstudio.css": {
    n: 2,
    motivo: "el peldaño del embudo (tramo, suma y mermas contiguos) y la barra apilada por facultad (suma 100 %)",
  },
  "universidad/criterios/criterios.css": {
    n: 1,
    motivo: "relleno de un rango con dos extremos redondeados (left y right a la vez): escalar los volvería rectos",
  },
  "universidad/marco/marco.css": {
    n: 1,
    motivo: "columna del histograma con borde superior redondeado: scaleY aplastaría el radio de las columnas bajas",
  },
};

function hojas(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const ruta = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === "node_modules" ? [] : hojas(ruta);
    return e.name.endsWith(".css") ? [ruta] : [];
  });
}

function animaLayout(css: string): number {
  const limpio = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return [...limpio.matchAll(/transition(?:-property)?\s*:\s*([^;}]+)/g)].filter(([, v]) => ANIMA_LAYOUT.test(v)).length;
}

const actual: Record<string, number> = {};
for (const ruta of hojas(RAIZ)) {
  const n = animaLayout(fs.readFileSync(ruta, "utf8"));
  if (n > 0) actual[path.relative(RAIZ, ruta).split(path.sep).join("/")] = n;
}

describe("barras de Cálculo de muestra sin animar layout", () => {
  test("el barrido ve las hojas del módulo", () => {
    expect(hojas(RAIZ).length).toBeGreaterThan(20);
    expect(animaLayout("a { transition: width 1s; }")).toBe(1);
    expect(animaLayout("a { transition: transform 1s, opacity 1s; }")).toBe(0);
  });

  test("ninguna hoja anima width, height, left o right fuera de sus excepciones", () => {
    const sobran = Object.entries(actual)
      .filter(([hoja, n]) => n > (EXCEPCIONES[hoja]?.n ?? 0))
      .map(([hoja, n]) => `${hoja}: ${n} (permitidas ${EXCEPCIONES[hoja]?.n ?? 0})`);
    expect(sobran).toEqual([]);
  });

  test("la lista de excepciones no guarda hojas que ya se arreglaron", () => {
    const viejas = Object.entries(EXCEPCIONES)
      .filter(([hoja, { n }]) => (actual[hoja] ?? 0) < n)
      .map(([hoja]) => hoja);
    expect(viejas).toEqual([]);
  });

  test("toda excepción trae su motivo", () => {
    for (const [, { motivo }] of Object.entries(EXCEPCIONES)) expect(motivo.length).toBeGreaterThan(20);
  });
});

describe("escalaBarra", () => {
  test("entrega la fracción como variable --p", () => {
    expect(escalaBarra(0.5)).toEqual({ "--p": "0.5" });
  });
  test("acota lo que sale del rango y lo que no es número", () => {
    expect(escalaBarra(1.7)).toEqual({ "--p": "1" });
    expect(escalaBarra(-3)).toEqual({ "--p": "0" });
    expect(escalaBarra(Number.NaN)).toEqual({ "--p": "0" });
    expect(escalaBarra(Number.POSITIVE_INFINITY)).toEqual({ "--p": "0" });
  });
  test("redondea a cuatro decimales", () => {
    expect(escalaBarra(1 / 3)).toEqual({ "--p": "0.3333" });
  });
});
