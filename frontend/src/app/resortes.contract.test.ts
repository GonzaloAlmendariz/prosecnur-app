import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

/**
 * Contrato de los resortes (18 nov 2026). Dos curvas `linear()` en `app/movimiento.css`, con sobreimpulso
 * acotado, y una regla de uso: el resorte solo gobierna `transform`. Aplicarlo a width, height, top o left
 * haría rebotar el layout; a la opacidad, pasaría de 1.
 */

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const leer = (rel: string) => fs.readFileSync(path.join(SRC, rel), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

const HOJAS = [
  "components/ContextTabRail.css",
  "components/kit-inputs.css",
  "components/popover.css",
  "components/toaster.css",
  "app/transiciones-de-vista.css",
];
const LAYOUT = /\b(width|height|top|left|right|bottom|margin|padding)\b/;
// El grupo de la píldora del dock anima posición y tamaño en una sola animación del navegador: no se puede
// separar la propiedad, y el diseño acepta que el resorte alcance su ancho.
const EXCEPCIONES = ["::view-transition-group(pulso-dock-activo)"];

const movimiento = leer("app/movimiento.css");

function lista(nombre: string): number[] {
  const m = movimiento.match(new RegExp(`${nombre}:\\s*(linear\\([^;]*\\));`, "g"));
  expect(m, nombre).not.toBeNull();
  const decl = m![m!.length - 1]!;
  expect(decl).toMatch(/linear\(0,/);
  expect(decl).toMatch(/(, | )1\);$/);
  return [...decl.matchAll(/(?:\(|, )(-?\d+(?:\.\d+)?)(?= \d|\)|,)/g)].map((x) => Number(x[1]));
}

describe("resortes", () => {
  test("las dos curvas viven en :root con soporte de linear() y respaldo", () => {
    expect(movimiento).toMatch(/:root\s*\{[^}]*--motion-ease-resorte:\s*var\(--motion-ease-out\);[^}]*--motion-ease-resorte-suave:\s*var\(--motion-ease-out\);/);
    const soporte = movimiento.match(/@supports \(transition-timing-function: linear\(0, 1\)\)\s*\{\s*:root\s*\{([^}]*)\}/);
    expect(soporte).not.toBeNull();
    expect(soporte![1]).toMatch(/--motion-ease-resorte:\s*linear\(/);
    expect(soporte![1]).toMatch(/--motion-ease-resorte-suave:\s*linear\(/);
  });

  test("el sobreimpulso queda en su rango", () => {
    const fuerte = Math.max(...lista("--motion-ease-resorte")) - 1;
    const suave = Math.max(...lista("--motion-ease-resorte-suave")) - 1;
    expect(fuerte).toBeGreaterThanOrEqual(0.012);
    expect(fuerte).toBeLessThanOrEqual(0.018);
    expect(suave).toBeGreaterThan(0);
    expect(suave).toBeLessThanOrEqual(0.006);
  });

  test.each(HOJAS)("%s usa el resorte solo sobre transform", (hoja) => {
    const css = leer(hoja);
    const keyframes = new Map<string, string>();
    for (const k of css.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*[^{}]*)\}/g)) keyframes.set(k[1]!, k[2]!);
    const bloques = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    let usos = 0;
    for (const [, selector, cuerpo] of bloques) {
      if (!cuerpo!.includes("--motion-ease-resorte")) continue;
      usos += 1;
      if (EXCEPCIONES.some((e) => selector!.includes(e))) continue;
      for (const decl of cuerpo!.split(";")) {
        if (!decl.includes("--motion-ease-resorte")) continue;
        const [prop, ...resto] = decl.split(":");
        const valor = resto.join(":");
        expect(valor, `${hoja}: ${prop}`).not.toMatch(LAYOUT);
        if (prop!.trim() === "transition") {
          for (const parte of valor.split(/,(?![^(]*\))/)) {
            if (parte.includes("--motion-ease-resorte")) expect(parte.trim(), hoja).toMatch(/^transform\b/);
          }
        } else if (prop!.trim() === "animation") {
          for (const parte of valor.split(/,(?![^(]*\))/)) {
            if (!parte.includes("--motion-ease-resorte")) continue;
            const nombre = parte.trim().split(/\s+/)[0]!;
            const cuerpoKf = keyframes.get(nombre);
            expect(cuerpoKf, `${hoja}: keyframes ${nombre}`).toBeDefined();
            const props = [...cuerpoKf!.matchAll(/([\w-]+)\s*:/g)].map((p) => p[1]);
            expect(props.length).toBeGreaterThan(0);
            for (const p of props) expect(p, `${hoja}: ${nombre}`).toBe("transform");
          }
        } else {
          // transition-timing-function suelto (perilla): solo la duración lo acompaña, la propiedad es transform.
          expect(prop!.trim(), hoja).toMatch(/^(transition|animation)(-timing-function)?$/);
        }
      }
    }
    expect(usos, `${hoja} debe usar un resorte`).toBeGreaterThan(0);
  });
});
