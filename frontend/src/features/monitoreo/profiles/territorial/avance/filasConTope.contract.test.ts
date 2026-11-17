/**
 * W13 y W7 (16 nov 2026). Las tarjetas de Avance › Resumen y Modelo › Metas repartían su alto sobrante entre las
 * filas (distritos de 67 px, motivos de 61 px), y en Avance › Distritos el marco de la tabla crecía hasta el pie y
 * dejaba la nota de lo que no cae en ningún distrito 383 px bajo la última fila. Las filas miden lo suyo, con tope,
 * la nota va pegada a la tabla y el sobrante queda debajo, dentro de la tarjeta (que no cambia de tamaño).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const hoja = (archivo: string) => fs.readFileSync(path.join(AQUI, archivo), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Las declaraciones de cada regla cuyo selector es exactamente `selector` (en cualquier @media). */
function reglas(css: string, selector: string): string[] {
  const escapado = selector.replace(/[.*+?^${}()|[\]\\>:]/g, "\\$&").replace(/\s+/g, "\\s+");
  return [...css.matchAll(new RegExp(`(?:^|[}\\s])${escapado}\\s*\\{([^}]*)\\}`, "g"))].map((m) => m[1]);
}

describe("las filas no se estiran al alto de su tarjeta", () => {
  it("Resumen: la tabla de distritos no ocupa el alto del marco", () => {
    const css = hoja("resumen.css");
    expect(reglas(css, ".mon-res-distritos .mon-res-tabla").join(";")).not.toMatch(/height:\s*100%/);
  });

  it("Resumen: los motivos crecen hasta 48 px y no reparten el sobrante", () => {
    const motivos = reglas(hoja("resumen.css"), ".mon-res-izquierda > .mon-res-panel:last-child > .mon-res-motivos").join(";");
    expect(motivos).toMatch(/grid-auto-rows:\s*minmax\(40px,\s*48px\)/);
    expect(motivos).not.toMatch(/1fr/);
    expect(motivos).toMatch(/align-content:\s*start/);
    expect(motivos).not.toMatch(/flex:\s*1/);
  });

  it("Resumen: la tarjeta de motivos mide lo suyo y no estira la lista enmarcada (F10)", () => {
    const tarjeta = reglas(hoja("resumen.css"), ".mon-res-izquierda > .mon-res-panel:last-child").join(";");
    expect(tarjeta).toMatch(/flex:\s*0 0 auto/);
    expect(tarjeta).not.toMatch(/flex:\s*1/);
  });

  it("Metas: la tabla de meta por distrito no se estira y sus filas miden 44 px", () => {
    const css = hoja("../modelo/modelo.css");
    expect(reglas(css, ".mon-mod-metas .mon-mod-izquierda > :first-child .mon-mod-tabla").join(";")).not.toMatch(/height:\s*100%/);
    expect(reglas(css, ".mon-mod-metas .mon-mod-izquierda > :first-child .mon-mod-tabla-marco").join(";")).toMatch(/flex:\s*0 1 auto/);
    expect(reglas(css, ".mon-mod-metas .mon-mod-izquierda > :first-child .mon-mod-tabla tbody tr").join(";")).toMatch(/height:\s*44px/);
  });

  it("Distritos: el marco de la tabla no crece y la nota va pegada a ella", () => {
    const css = hoja("distritosDeAvance.css");
    expect(reglas(css, ".mon-dis-tabla-panel .mon-res-tabla-marco").join(";")).toMatch(/flex:\s*0 1 auto/);
  });
});
