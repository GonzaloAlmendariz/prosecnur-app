import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

import { formatoMargen, frasesDeff, origenDelDeff } from "./formatoMargen";

/**
 * Z11: el margen salía "±2.8 pp" en Ajustes y "±2.8 %" en Muestra. Es la semiamplitud de un intervalo
 * sobre una proporción, así que se escribe en puntos porcentuales, y sale de una sola función.
 */
describe("formatoMargen", () => {
  test("puntos porcentuales con decimales fijos", () => {
    expect(formatoMargen(0.028)).toBe("±2.8 pp");
    expect(formatoMargen(0.03)).toBe("±3.0 pp");
    expect(formatoMargen(0.1, 0)).toBe("±10 pp");
    expect(formatoMargen(null)).toBe("—");
    expect(formatoMargen(Number.NaN)).toBe("—");
  });
});

describe("origenDelDeff", () => {
  test("DEFF 1 heredado o sin declarar con rutas de 8: supuesto que no corrige por la ruta (el caso de acnur_acg)", () => {
    const heredado = origenDelDeff({ design_effect: 1, design_effect_fuente: "legado" }, 8);
    expect(heredado).toEqual({ valor: "1.0", origen: "heredado sin fuente", supuesto: true, sinCorregir: true });
    expect(frasesDeff(heredado, 8)).toBe("DEFF 1.0, heredado sin fuente, no corrige por rutas de 8");
    expect(origenDelDeff({ design_effect: 1 }, 8)).toMatchObject({ origen: "sin declarar", supuesto: true, sinCorregir: true });
  });
  test("cada fuente dice de dónde sale", () => {
    expect(origenDelDeff({ design_effect: 1.5, design_effect_fuente: "manual" }, 8)).toEqual({ valor: "1.5", origen: "escrito a mano", supuesto: false, sinCorregir: false });
    expect(origenDelDeff({ design_effect: 1.56, design_effect_fuente: "icc_biblioteca", icc_aplicado: { id: "x", estudio: "ENAHO", icc: 0.08 } }, 8)).toMatchObject({ valor: "1.56", origen: "ICC de ENAHO", supuesto: false });
    expect(origenDelDeff({ design_effect: 1.2, design_effect_fuente: "por_declarar" }, 8)).toMatchObject({ valor: "1.2", supuesto: true, sinCorregir: false });
    expect(origenDelDeff({ design_effect: 1, design_effect_fuente: "por_declarar" }, 1).sinCorregir).toBe(false);
  });
});

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(aqui, "../..");
function fuentes(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) return fuentes(f);
    return /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [f] : [];
  });
}

describe("una sola función para el margen en Hojas de ruta", () => {
  test("nadie más escribe ±cifra con su unidad a mano", () => {
    // Centinela: si el barrido deja de ver el feature, el guard pasaría en verde sin mirar nada.
    expect(fuentes(raiz).length).toBeGreaterThan(80);
    const hallazgos = fuentes(raiz)
      .filter((f) => !f.endsWith(`${path.sep}formatoMargen.ts`))
      .flatMap((f) =>
        readFileSync(f, "utf8")
          .split("\n")
          .map((l, i) => [l, i] as const)
          .filter(([l]) => !/^\s*(\/\/|\*)/.test(l) && /±\s*(\$\{|\{)/.test(l))
          .map(([, i]) => `${path.relative(raiz, f)}:${i + 1}`),
      );
    expect(hallazgos, "Usa formatoMargen de mapa/muestra/formatoMargen.ts").toEqual([]);
  });
});
