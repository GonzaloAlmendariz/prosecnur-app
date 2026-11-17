import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * **Paneles hermanos al ras** (Gonzalo, 16/11/2026: "¿por qué estos cuadros tienen alturas diferentes? Esos son errores
 * de diseño base"). Tercera vez en el día (reparto contra equipo, asignación contra plan de campo, cara 1 contra cara 2),
 * así que va como contrato: las grillas que ponen paneles lado a lado estiran a sus hijos (`align-items: stretch`) y no
 * los alinean arriba. Las que llevan una columna fija al hacer scroll (`position: sticky`, lista de Zonas e inspector de
 * Unidades) quedan fuera: `start` es lo que hace funcionar el sticky.
 */

const aqui = path.dirname(fileURLToPath(import.meta.url));

/** Archivo y selector de cada grilla de paneles hermanos de la campaña territorial. */
const GRILLAS: [archivo: string, selector: string][] = [
  ["territorial.css", ".rec-terr-tarjetas"],
  ["paquetes.css", ".rec-terr-paquetes"],
  ["maquetaFicha.css", ".rec-maqueta"],
  ["tableroEntrega.css", ".rec-tab-cuerpo"],
];

/** El valor de `align-items` en el primer bloque cuyo selector es exactamente ese; `null` si no lo declara. */
export function alineacionDe(css: string, selector: string): string | null {
  const limpio = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const bloque = new RegExp(`(^|\\n)\\s*${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`).exec(limpio);
  if (!bloque) return null;
  return /align-items\s*:\s*([a-z-]+)/.exec(bloque[2])?.[1] ?? null;
}

describe("paneles hermanos al ras", () => {
  for (const [archivo, selector] of GRILLAS) {
    it(`${selector} (${archivo}) estira a sus paneles`, () => {
      const css = readFileSync(path.join(aqui, archivo), "utf8");
      expect(alineacionDe(css, selector)).toBe("stretch");
    });
  }

  it("el detector lee el bloque exacto y no se deja engañar por un comentario", () => {
    expect(alineacionDe(".a {\n  align-items: start;\n}", ".a")).toBe("start");
    expect(alineacionDe("/* .a { align-items: stretch; } */\n.a {\n  align-items: start;\n}", ".a")).toBe("start");
    expect(alineacionDe(".a-b { align-items: stretch; }\n.a {\n  display: grid;\n}", ".a")).toBeNull();
  });
});
