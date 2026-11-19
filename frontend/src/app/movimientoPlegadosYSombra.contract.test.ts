import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

/**
 * Contrato de W4 (sombra de la cabecera de PulsoTable ligada al scroll) y W7 (plegados con movimiento).
 * Lee el CSS: sin soporte de las funciones nuevas la app debe quedar como antes, y lo animado es solo
 * opacidad y transform.
 */
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const quitar = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const tabla = quitar(fs.readFileSync(path.join(AQUI, "../components/kit-table.css"), "utf8"));
const mov = quitar(fs.readFileSync(path.join(AQUI, "movimiento.css"), "utf8"));

/** Cuerpo del bloque `@supports` que empieza en `inicio`, con llaves balanceadas. */
function bloque(css: string, inicio: string): string {
  const i = css.indexOf(inicio);
  if (i < 0) return "";
  let nivel = 0;
  for (let j = css.indexOf("{", i); j < css.length; j += 1) {
    if (css[j] === "{") nivel += 1;
    if (css[j] === "}") {
      nivel -= 1;
      if (nivel === 0) return css.slice(i, j + 1);
    }
  }
  return "";
}

describe("W4: sombra de cabecera ligada al scroll", () => {
  const soporte = bloque(tabla, "@supports (animation-timeline: scroll())");
  test("vive en un pseudo-elemento, bajo @supports, y no estorba al puntero", () => {
    expect(soporte).toMatch(/\.pulso-table-scroll::before/);
    expect(soporte).toMatch(/pointer-events:\s*none/);
    expect(soporte).not.toMatch(/box-shadow/);
  });
  test("lo animado es opacity con línea de tiempo de scroll", () => {
    const cuerpo = soporte.slice(soporte.indexOf("{") + 1);
    expect(cuerpo).toMatch(/animation-timeline:\s*scroll\(/);
    const kf = bloque(tabla, "@keyframes pulso-table-sombra-cabecera");
    expect(kf).toMatch(/opacity/);
    expect(kf).not.toMatch(/transform|box-shadow/);
  });
  test("fuera del @supports no hay línea de tiempo de scroll", () => {
    expect(tabla.replace(soporte, "")).not.toMatch(/animation-timeline/);
  });
});

describe("W7: plegados con movimiento", () => {
  const soporte = bloque(mov, "@supports selector(::details-content)");
  test("la regla vive bajo @supports selector(::details-content)", () => {
    expect(soporte).toMatch(/details[^{]*::details-content/);
    expect(mov.replace(soporte, "")).not.toMatch(/::details-content/);
  });
  test("solo transiciona opacity, transform y content-visibility", () => {
    const props = [...soporte.matchAll(/transition:\s*([^;]+);/g)]
      .filter((m) => !/^none/.test(m[1]!.trim()))
      .flatMap((m) => m[1]!.split(",").map((t) => t.trim().split(/\s+/)[0]));
    expect(props.length).toBeGreaterThan(0);
    for (const p of props) expect(["opacity", "transform", "content-visibility"]).toContain(p);
  });
  test("tiene rama de movimiento reducido sin transición", () => {
    expect(soporte).toMatch(/prefers-reduced-motion:\s*reduce\)\s*\{[^}]*transition:\s*none/);
  });
});
