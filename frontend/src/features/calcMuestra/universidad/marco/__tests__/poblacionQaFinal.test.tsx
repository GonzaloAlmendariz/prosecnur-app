/**
 * QA final de aulas, ítem 4: Población.
 *
 * - Las cajas del embudo cortaban el rótulo a dos líneas con puntos
 *   suspensivos y escondían el valor del criterio ("Condición de matrícula:…",
 *   "Ciclo o nivel curricular: de 0 …").
 * - Carreras por facultad decía "1,284 28 %, personas": cifra, porcentaje y
 *   unidad en un orden que no se lee. La regla de la casa es "421 (52.6 %)".
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ClassroomBarPlot } from "../marcoCharts";

describe("embudo de Población", () => {
  it("el rótulo de cada caja se ve entero, sin recorte a dos líneas", () => {
    const css = readFileSync(resolve(__dirname, "../marco.css"), "utf8");
    const regla = css.match(/\.cmv2-marco-flujo-main \.cmv2-uni-flujo\[data-orientacion="adaptive"\] \.cmv2-uni-flujo-label[^{]*\{([^}]*)\}/);
    expect(regla, "regla del rótulo en el flujo adaptativo del marco").not.toBeNull();
    expect(regla![1]).toMatch(/-webkit-line-clamp:\s*unset/);
    expect(regla![1]).toMatch(/overflow:\s*visible/);
  });
});

describe("barras con conteo y porcentaje", () => {
  it("dice la cifra con su unidad y el porcentaje entre paréntesis", () => {
    const html = renderToStaticMarkup(
      <ClassroomBarPlot rows={[{ label: "Diego Ivan", value: 1284 }, { label: "Otra", value: 3300 }]} ariaLabel="carreras" unit="personas" total={4584} />,
    );
    expect(html).toContain("1,284 <small>personas (28 %)</small>");
    expect(html).not.toContain("%, personas");
  });
});
