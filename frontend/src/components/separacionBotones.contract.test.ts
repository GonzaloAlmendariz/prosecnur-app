import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

// Botones con borde propio no van pegados: al menos 6 px entre ellos y margen contra el borde de su contenedor.
// Medido el 18 dic 2026 en Gráficos y Dashboard: el riel de pestañas reservaba 16 px de canal de barra de
// desplazamiento a la derecha (`scrollbar-gutter: stable` de `.pulso-adaptive-rail`) y dejaba los botones a 0 px del
// borde izquierdo y a 4 px entre sí; los filtros del Informe iban a 4 px.

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const leer = (rel: string) => fs.readFileSync(path.join(SRC, rel), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

function cuerpo(css: string, selector: string): string {
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (m[1].trim().replace(/\s+/g, " ") === selector) return m[2];
  }
  throw new Error(`no está la regla ${selector}`);
}

const PX: Record<string, number> = { "var(--pulso-space-1)": 4, "var(--pulso-space-2)": 8, "var(--pulso-space-3)": 12 };
function px(valor: string): number {
  const v = valor.trim();
  if (PX[v] !== undefined) return PX[v];
  const fallback = v.match(/^var\(--[\w-]+,\s*(.+)\)$/);
  if (fallback) return px(fallback[1]);
  const n = v.match(/^([\d.]+)px$/);
  if (n) return Number(n[1]);
  throw new Error(`valor de separación no reconocido: ${v}`);
}
const gap = (c: string) => px((c.match(/(?:^|;)\s*gap:\s*([^;]+);/) ?? [])[1] ?? "");

describe("separación entre botones con borde", () => {
  const riel = leer("components/ContextTabRail.css");

  test("el riel de pestañas no reserva canal de barra de desplazamiento (los botones quedan centrados)", () => {
    expect(cuerpo(riel, ".pulso-context-tab-layout > .pulso-adaptive-rail")).toMatch(/scrollbar-gutter:\s*auto/);
  });

  test("los botones del riel van a 8 px y nunca a menos de 6 px en pantallas bajas", () => {
    expect(gap(cuerpo(riel, ".pulso-context-tab-list"))).toBeGreaterThanOrEqual(8);
    const bajo = riel.match(/@media \(max-height: 720px\)\s*\{\s*\.pulso-context-tab-rail\s*\{([^}]*)\}/);
    expect(bajo?.[1]).toMatch(/--pulso-rail-separacion:\s*6px/);
  });

  test("los filtros del Informe de Gráficos van a 8 px", () => {
    expect(gap(cuerpo(leer("features/graficos/vistaGeneral/vistaGeneral.css"), ".pulso-f6-vg-resumen"))).toBeGreaterThanOrEqual(8);
  });

  test("el lector de valores reconoce lo que mide (vacuna)", () => {
    expect(gap("display: flex; gap: var(--pulso-space-1);")).toBe(4);
    expect(gap("gap: var(--x, var(--pulso-space-2));")).toBe(8);
  });
});
