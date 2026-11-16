/**
 * Avance › Resumen con `panel=distritos` y `panel=ritmo` (16 nov 2026). Las dos subvistas seguían con el diseño
 * anterior: distritos en mayúsculas, rótulos en versalitas ("VÁLIDAS", "BRECHA", "REVISIÓN"), "S/D", una fecha en
 * otro formato y un gráfico de Plotly verde azulado y granate junto a "Ritmo del campo" en azul y naranja. Aquí se
 * comprueba que el punto de montaje las pinta con el kit de Resumen y que el gráfico declara su entrada.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { TerritorialAdvanceWorkbench } from "../TerritorialAdvanceWorkbench";
import { CORTE_DE_RESUMEN } from "./fixtures/corteDeResumen";
import { RitmoDiario } from "./RitmoDiario";

const AQUI = path.dirname(fileURLToPath(import.meta.url));

function pintar(panel: "distritos" | "ritmo", reports: MonitoreoTerritorialDashboard = CORTE_DE_RESUMEN) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[`/monitoreo?modo=territorial&seccion=avance&pestana=resumen&panel=${panel}`]}>
      <TerritorialAdvanceWorkbench pestanaActiva={panel} reports={reports} />
    </MemoryRouter>,
  );
}

function textos(html: string): string[] {
  return html.replace(/<title>[\s\S]*?<\/title>/g, " ").split(/<[^>]+>/).map((texto) => texto.trim()).filter(Boolean);
}

const VETADOS = ["S/D", "S/M", "SAN JUAN DE LURIGANCHO", "SAN MARTIN DE PORRES", "Revisión", "Brecha", "Kobo"];

describe("Avance › Resumen › Distritos", () => {
  const html = pintar("distritos");

  it("se monta con su readiness y el kit de la tabla de Resumen", () => {
    expect(html).toContain('data-audit-ready="monitoreo-territorial-avance-distritos"');
    expect(html).toContain('class="mon-res-tabla mon-dis-tabla"');
    expect(html).not.toContain("mon-territorial-exec-district-card");
  });

  it("nombra los distritos como se escriben y usa el vocabulario del módulo", () => {
    const visibles = textos(html);
    expect(visibles).toContain("San Juan de Lurigancho");
    expect(visibles).toContain("San Martín de Porres");
    expect(visibles).toContain("En observación");
    expect(visibles).toContain("Cuentan / meta");
    for (const vetado of VETADOS) expect(visibles.filter((texto) => texto.includes(vetado))).toEqual([]);
    expect(visibles.filter((texto) => texto.includes("·"))).toEqual([]);
  });

  it("las barras se llenan escalonadas", () => {
    expect(html.match(/<i data-entra="llena" style="width:[^"]*--i:\d+"/g)?.length ?? 0).toBeGreaterThanOrEqual(4);
  });

  it("cada distrito abre Recorrido por GPS con un botón con nombre", () => {
    expect(html).toContain('aria-label="San Juan de Lurigancho, ver en Recorrido por GPS"');
  });

  it("declara lo que no cae en ningún distrito y la base de las cuotas", () => {
    const visibles = textos(html);
    expect(visibles).toContain("2 encuestas del corte sin distrito (0 cuentan)");
    expect(visibles.some((texto) => texto.endsWith("metas por distrito cumplidas"))).toBe(true);
    expect(visibles.some((texto) => texto.startsWith("La cuota suma 422 casos y la tabla 37"))).toBe(true);
    expect(visibles.filter((texto) => texto.startsWith("Faltan") && !texto.endsWith("en distritos"))).toEqual(["Faltan"]);
  });

  it("las cuotas de sexo y edad llevan rótulos de persona", () => {
    const visibles = textos(html);
    expect(visibles).toContain("Cuotas de sexo y edad");
    expect(visibles).toContain("60 o más");
    expect(visibles).not.toContain("60+");
  });
});

describe("Avance › Resumen › Ritmo diario", () => {
  const html = pintar("ritmo");

  it("se monta con su readiness, sin Plotly", () => {
    expect(html).toContain('data-audit-ready="monitoreo-territorial-avance-ritmo"');
    expect(html).not.toContain("dash-plotly-chart");
    expect(html).not.toContain("mon-territorial-rhythm");
  });

  it("dibuja barras que crecen en barrido y una línea que se traza", () => {
    const barras = html.match(/<rect class="mon-rd-barra"[^>]*style="--d:\d+ms"/g) ?? [];
    expect(barras).toHaveLength(3);
    expect(html).toMatch(/<path class="mon-rd-linea" d="M[^"]+" pathLength="1"/);
    expect(html).toContain('class="mon-rd-meta"');
  });

  it("habla con las fechas y palabras del módulo", () => {
    const visibles = textos(html);
    for (const rotulo of ["13/06", "14/06", "16/06", "Acumulado para la meta", "Encuestas del día", "Faltan para la meta"]) {
      expect(visibles).toContain(rotulo);
    }
    for (const vetado of VETADOS) expect(visibles.filter((texto) => texto.includes(vetado))).toEqual([]);
    expect(visibles).toContain("Suma de días");
    expect(visibles).not.toContain("Al corte");
    // El fixture no trae fila sin_fecha: no hay aviso de encuestas fuera de la serie.
    expect(visibles.filter((texto) => texto.includes("fuera de esta serie"))).toEqual([]);
  });

  it("si la serie no trae UMP y el corte declara completas, dice Sin dato y no cero", () => {
    const visibles = textos(renderToStaticMarkup(
      <MemoryRouter><RitmoDiario reports={CORTE_DE_RESUMEN} umpTotal={3} umpCompletasDelCorte={2} /></MemoryRouter>,
    ));
    expect(visibles).toContain("Sin dato");
    expect(visibles).toContain("La serie diaria no las trae; el corte declara 2");
  });

  it("sin días fechados, el vacío va dentro de su bloque", () => {
    const vacio = pintar("ritmo", { ...CORTE_DE_RESUMEN, advance: { ...CORTE_DE_RESUMEN.advance, daily: [] } } as unknown as MonitoreoTerritorialDashboard);
    expect(vacio).toContain('data-audit-ready="vacio:sin-ritmo"');
    expect(textos(vacio)).toContain("Sin días con fecha en el corte");
  });

  it("la hoja anima con transform y dashoffset, y nada con movimiento reducido", () => {
    const css = fs.readFileSync(path.join(AQUI, "ritmoDiario.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).toMatch(/@keyframes mon-rd-crece\s*\{\s*from\s*\{\s*transform:\s*scaleY\(0\);/);
    expect(css).toMatch(/@keyframes mon-rd-traza\s*\{\s*from\s*\{\s*stroke-dashoffset:\s*1;/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.mon-rd-barra,\s*\.mon-rd-linea,\s*\.mon-rd-punto\s*\{\s*animation:\s*none;/);
  });
});
