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

describe("W11: sombra con línea de tiempo con nombre en el panel de mesa y rótulos del dock sin solape", () => {
  const mesa = quitar(fs.readFileSync(path.join(AQUI, "../components/procesamiento/mesa-procesamiento.css"), "utf8"));
  const vistas = quitar(fs.readFileSync(path.join(AQUI, "transiciones-de-vista.css"), "utf8"));
  const soporte = bloque(mesa, "@supports (animation-timeline: scroll()) and (timeline-scope: --x)");

  test("la sombra de tabla cuenta su borde dentro de los 6 px (sin 1 px de desplazamiento en reposo)", () => {
    const antes = bloque(tabla, "@supports (animation-timeline: scroll())");
    expect(antes).toMatch(/box-sizing:\s*border-box/);
  });
  test("el cuerpo publica la línea de tiempo y el panel la expone", () => {
    expect(soporte).toMatch(/timeline-scope:\s*--pulso-mesa-desplazamiento/);
    expect(soporte).toMatch(/scroll-timeline:\s*--pulso-mesa-desplazamiento block/);
    expect(soporte).toMatch(/animation-timeline:\s*--pulso-mesa-desplazamiento/);
    expect(soporte).toMatch(/animation-range:\s*0px 24px/);
  });
  test("la sombra vive en un pseudo-elemento, sin box-shadow, y no estorba al puntero", () => {
    expect(soporte).toMatch(/\.pulso-panel-header::after/);
    expect(soporte).toMatch(/pointer-events:\s*none/);
    expect(soporte).not.toMatch(/box-shadow/);
    const kf = bloque(mesa, "@keyframes pulso-panel-sombra-cabecera");
    expect(kf).toMatch(/opacity/);
    expect(kf).not.toMatch(/transform|box-shadow/);
  });
  test("fuera del @supports no hay línea de tiempo con nombre", () => {
    expect(mesa.replace(soporte, "")).not.toMatch(/animation-timeline|scroll-timeline|timeline-scope/);
  });
  test("el rótulo saliente de la píldora termina antes de que entre el nuevo", () => {
    const sale = bloque(vistas, "@keyframes pulso-vt-dock-sale");
    const entra = bloque(vistas, "@keyframes pulso-vt-dock-entra");
    // El viejo termina al 55 % y el nuevo empieza al 45 %: se cruzan diez puntos con los dos por debajo de 0.2, así
    // nunca se leen dos rótulos a la vez ni la píldora desaparece del todo a mitad del viaje.
    expect(sale).toMatch(/55%,\s*100%\s*\{\s*opacity:\s*0/);
    expect(entra).toMatch(/0%,\s*45%\s*\{\s*opacity:\s*0/);
    expect(vistas).toMatch(/view-transition-old\(pulso-dock-activo\)\s*\{[^}]*pulso-vt-dock-sale/);
    expect(vistas).toMatch(/view-transition-new\(pulso-dock-activo\)\s*\{[^}]*pulso-vt-dock-entra/);
  });
});
