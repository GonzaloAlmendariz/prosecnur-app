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
import { RitmoDiario, TITULO_DEL_RITMO } from "./RitmoDiario";
import { TITULO_DE_DISTRITOS } from "./DistritosDeAvance";
import { RotuloDePestanaProvider } from "../navegacion/RotuloDePestana";
import { subvistasDePestana } from "../navegacion/direccionTerritorial";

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
    expect(visibles).toContain("Efectivas / meta");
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
    for (const rotulo of ["13 jun", "14 jun", "16 jun", "Acumulado para la meta", "Encuestas del día", "Faltan para la meta"]) {
      expect(visibles).toContain(rotulo);
    }
    for (const vetado of VETADOS) expect(visibles.filter((texto) => texto.includes(vetado))).toEqual([]);
    expect(visibles).toContain("Suma de días");
    expect(visibles).not.toContain("Al corte");
    // El fixture no trae fila sin_fecha: no hay aviso de encuestas fuera de la serie.
    expect(visibles.filter((texto) => texto.includes("fuera de esta serie"))).toEqual([]);
  });

  // W16: el corte declara las completas; se muestran con su fuente en vez de "Sin dato" y una explicación.
  it("si la serie no trae UMP y el corte declara completas, muestra las del corte con su fuente", () => {
    const visibles = textos(renderToStaticMarkup(
      <MemoryRouter><RitmoDiario reports={CORTE_DE_RESUMEN} umpTotal={3} umpCompletasDelCorte={2} /></MemoryRouter>,
    ));
    expect(visibles).not.toContain("Sin dato");
    expect(visibles.filter((texto) => texto.includes("serie diaria"))).toEqual([]);
    const indice = visibles.indexOf("UMP completas");
    expect(visibles.slice(indice, indice + 3)).toEqual(["UMP completas", "2", "de 3, según el corte"]);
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

// W7 (16 nov 2026): en Distritos y Ritmo diario el rótulo decía "Avance / Resumen", con "Resumen" dos veces (el título
// de la pestaña y la opción del selector) y sin nombrar lo que se veía.
describe("el rótulo de Distritos y Ritmo diario nombra lo que se ve", () => {
  const conRotulo = (panel: "distritos" | "ritmo") => renderToStaticMarkup(
    <MemoryRouter initialEntries={[`/monitoreo?modo=territorial&seccion=avance&pestana=resumen&panel=${panel}`]}>
      <RotuloDePestanaProvider valor={{ antetitulo: "Avance", titulo: "Resumen", subvistas: subvistasDePestana("avance", "resumen", panel), panel, onSubvista: () => undefined }}>
        <TerritorialAdvanceWorkbench pestanaActiva={panel} reports={CORTE_DE_RESUMEN} />
      </RotuloDePestanaProvider>
    </MemoryRouter>,
  );
  const titulos = (html: string) => [...html.matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/g)].map((m) => m[1].replace(/<[^>]+>/g, "").trim());

  for (const [panel, titulo] of [["distritos", TITULO_DE_DISTRITOS], ["ritmo", TITULO_DEL_RITMO]] as const) {
    it(`${panel}: el título es "${titulo}", una sola vez, y no "Resumen"`, () => {
      const html = conRotulo(panel);
      const h2 = [...html.matchAll(/<h2>([^<]*)<\/h2>/g)].map((m) => m[1]);
      expect(h2).toEqual([titulo]);
      expect(titulos(html).filter((texto) => texto === titulo)).toHaveLength(1);
      expect(titulos(html)).not.toContain("Resumen");
      // Un solo selector de sub-vistas.
      expect(html.match(/role="radiogroup"/g)).toHaveLength(1);
    });
  }
});

describe("Distritos sin muestra", () => {
  it("dice que faltan los distritos y lleva a la muestra de Hojas de ruta", () => {
    const html = pintar("distritos", { ...CORTE_DE_RESUMEN, district_progress: [], advance: undefined } as unknown as MonitoreoTerritorialDashboard);
    expect(html).toContain("Faltan los distritos del estudio");
    expect(html).toContain("Abrir la muestra en Hojas de ruta");
    expect(html).not.toContain("SAN MARTIN DE PORRES");
  });
});
