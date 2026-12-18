import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

// Pasada de controles del 18 dic 2026: los controles de la app son planos (sin degradado ni sombra proyectada), el
// deshabilitado se distingue del activo y el anillo de foco toma el tono del módulo. Este contrato impide que vuelva
// el relieve en las reglas compartidas que pintan a todos los módulos.

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const leer = (rel: string) => fs.readFileSync(path.join(SRC, rel), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Cuerpo de la primera regla cuyo selector (sin espacios de más) es exactamente `selector`. */
function cuerpo(css: string, selector: string): string {
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (m[1].trim().replace(/\s+/g, " ") === selector) return m[2];
  }
  throw new Error(`no está la regla ${selector}`);
}

/** Una sombra proyectada: alguna capa no `inset` con desplazamiento o desenfoque (un anillo `0 0 0 Npx` no cuenta). */
function proyecta(c: string): boolean {
  const m = c.match(/box-shadow:\s*([^;]+);/);
  if (!m || m[1].trim() === "none") return false;
  return m[1].split(/,(?![^(]*\))/).some((capa) => {
    if (/inset/.test(capa) || /var\(/.test(capa)) return false;
    const n = (capa.replace(/(rgba?|color-mix)\([^)]*\)+/g, "").match(/-?[\d.]+(?=px)/g) ?? []).map(Number);
    return n.length >= 2 && (n[0] !== 0 || n[1] !== 0 || (n[2] ?? 0) !== 0);
  });
}

describe("controles planos en las reglas compartidas", () => {
  const tema = leer("app/theme.css");
  const casos = [
    "button",
    'button:where(:hover:not(:disabled):not(.is-active):not(.is-on):not([aria-selected="true"]):not([aria-pressed="true"]))',
    "input, textarea, select",
    ".pulso-module-tile.is-current",
    ".pulso-phase-pill.is-active",
    ".pulso-project-chip",
    ".pulso-project-switch",
    '.pulso-switch[aria-checked="true"]',
  ];
  test.each(casos)("%s: sin degradado ni sombra proyectada", (selector) => {
    const c = cuerpo(tema, selector);
    expect(c).not.toMatch(/gradient\(/);
    expect(proyecta(c)).toBe(false);
  });

  test("el detector reconoce una sombra proyectada (vacuna)", () => {
    expect(proyecta("box-shadow: inset 0 1px 0 #fff, 0 4px 12px rgba(0, 36, 87, 0.07);")).toBe(true);
    expect(proyecta("box-shadow: 0 0 0 4px var(--x);")).toBe(false);
    expect(proyecta("box-shadow: none;")).toBe(false);
  });

  test.each([".pulso-nav-cluster", ".pulso-phase-pillbar", ".pulso-command-bar"])(
    "%s: una sola capa lisa, a lo sumo una sombra de contacto de 2 px",
    (selector) => {
      const c = cuerpo(tema, selector);
      expect(c).not.toMatch(/gradient\(/);
      expect(c).not.toMatch(/inset|backdrop-filter/);
      expect(c).toMatch(/box-shadow:\s*(none|0 1px 2px rgba\([^)]*\));/);
    },
  );

  test("la barra de fases de Procesamiento no repone el halo", () => {
    expect(proyecta(cuerpo(tema, ".pulso-processing-phase-bar"))).toBe(false);
  });

  test("el dock de módulos no lleva sombra", () => {
    expect(cuerpo(tema, ".pulso-module-dock")).toMatch(/box-shadow:\s*none/);
  });

  test("el indicador deslizante relleno no lleva halo", () => {
    expect(cuerpo(tema, ".pulso-gliding-tab-list")).toMatch(/--pulso-gliding-indicator-shadow:\s*none/);
  });
});

/** Luminancia relativa de un #rrggbb. */
function lum(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contraste = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
/** color-mix en srgb de dos #rrggbb, `p` del primero. */
function mezcla(a: string, b: string, p: number): string {
  const c = [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * p + parseInt(b.slice(i, i + 2), 16) * (1 - p)));
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
}

describe("deshabilitado que se distingue del activo", () => {
  const tokens = fs.readFileSync(path.join(SRC, "app/tokens.css"), "utf8");
  const hex = (nombre: string) => tokens.match(new RegExp(`${nombre}:\\s*(#[0-9a-f]{6})`, "i"))?.[1] ?? "";
  const controles = leer("app/tokens-controles.css");

  test("el gris deshabilitado queda entre 1.8:1 y 3.2:1 sobre blanco y lejos del ícono activo", () => {
    const m = controles.match(/--pulso-control-disabled-fg:\s*color-mix\(in srgb, var\(--pulso-text-faint\) (\d+)%, var\(--pulso-surface\)\)/);
    expect(m, "--pulso-control-disabled-fg mezcla text-faint con la superficie").not.toBeNull();
    const gris = mezcla(hex("--pulso-text-faint"), hex("--pulso-surface"), Number(m![1]) / 100);
    const sobreBlanco = contraste(gris, "#ffffff");
    expect(sobreBlanco).toBeGreaterThanOrEqual(1.8);
    expect(sobreBlanco).toBeLessThanOrEqual(3.2);
    // El ícono activo (text-soft) tiene que leerse claramente más fuerte que el apagado.
    expect(contraste(hex("--pulso-text-soft"), "#ffffff") / sobreBlanco).toBeGreaterThan(2.5);
    // Vacuna: text-faint, el valor anterior, no pasaba.
    expect(contraste(hex("--pulso-text-faint"), "#ffffff")).toBeGreaterThan(3.2);
  });

  test("los deshabilitados del kit usan el token, no text-faint", () => {
    for (const hoja of ["components/kit-buttons.css", "components/kit-boton-quieto.css", "components/kit-segmentado.css", "components/kit-chip-seleccion.css"]) {
      const css = leer(hoja);
      const reglas = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => /disabled|deshabilitado/.test(m[1]));
      expect(reglas.length, hoja).toBeGreaterThan(0);
      for (const r of reglas) expect(r[2], `${hoja}: ${r[1].trim()}`).not.toContain("--pulso-text-faint");
    }
  });
});

describe("anillo de foco en el tono del módulo", () => {
  test("--mov-foco se redeclara sobre los controles (en :root se resolvía navy)", () => {
    const css = leer("app/tokens-controles.css");
    const m = css.match(/:where\(([^)]*)\)\s*\{\s*--mov-foco:\s*2px solid var\(--module-accent, var\(--pulso-primary\)\);/);
    expect(m).not.toBeNull();
    for (const el of ["button", "a", "input", "select", "textarea"]) expect(m![1].split(/,\s*/)).toContain(el);
  });
});
