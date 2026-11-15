import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const featureDir = __dirname;

function read(relativePath: string) {
  return fs.readFileSync(path.join(featureDir, relativePath), "utf8");
}

describe("CalcMuestra workbench geometry", () => {
  it("uses the available route width without changing the shared shell", () => {
    const css = read("calcMuestra.css");
    const motorCss = read("motor/motor.css");

    expect(css).toMatch(/\.pulso-main:has\(\.cmv2-frame\)\s*\{[^}]*max-width:\s*none/s);
    expect(css).toMatch(/\.cmv2-commandbar\s*\{[^}]*width:\s*100%/s);
    expect(motorCss).toMatch(/\.rec-resumen-shell\s*\{[^}]*width:\s*100%/s);
  });

  it("keeps one scroll owner in the university desk", () => {
    const css = read("calcMuestra.css");

    expect(css).toMatch(/\.cmv2-workbench\.pulso-context-tab-layout\s*>\s*\.cmv2-main\s*\{[^}]*overflow:\s*hidden/s);
    expect(css).toMatch(/\.cmv2-tab-panel\s*\{[^}]*overflow:\s*auto/s);
  });

  // QA aulas o3b, ítem 5: cada tarjeta mide su contenido (sin filas de 1fr que
  // dejaban bandas vacías) y la grilla va en cuatro columnas a 1440.
  // Datos aulas 2026-11-15, ítem 2: pasó de intrinsic a equal. Con las
  // categorías acotadas a un número fijo de filas, `1fr` iguala las tarjetas
  // sin las bandas de 200 px que motivaron el intrinsic de la oleada 3b.
  it("declares Variables as an equal card grid for geometry QA (datos aulas, 2)", () => {
    const tab = read("universidad/definicion/DefVariablesTab.tsx");
    const card = read("universidad/definicion/VariableMapCard.tsx");
    const css = read("universidad/definicion/variablesGrilla.css");

    expect(tab).toContain("data-qa-geometry-group={`calc-variable-${seccion.id}`}");
    expect(tab).toMatch(/data-qa-geometry-group=\{`calc-variable-\$\{seccion\.id\}`\}\s*data-qa-geometry-contract="equal"/);
    expect(card).toContain("data-qa-geometry-member");
    expect(css).toMatch(/\.cmv2-defi-var-grid\s*\{[^}]*grid-template-columns:\s*repeat\(auto-fill, minmax\(min\(100%, 290px\), 1fr\)\)/s);
    expect(css).toMatch(/\.cmv2-defi-var-grid\s*\{[^}]*grid-auto-rows:\s*1fr/s);
  });
});
