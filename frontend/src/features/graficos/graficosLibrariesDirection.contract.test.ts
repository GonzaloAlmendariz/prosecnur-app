import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { GraficadorMetadata } from "../../api/client";
import { PANELES_POR_MODULO } from "../../lib/navegacion/manifiesto";
import {
  panelAbiertoEn,
  searchConPanel,
  searchSinPanel,
} from "../../lib/navegacion/paneles";
import { graficadorAvailabilityLabel } from "./GraficadorPicker";
import { compatibleGraficadorRef } from "./GraficosLibrariesHost";
import {
  PANEL_ESTRUCTURA_LAMINAS,
  PANELES_GRAFICOS,
  PANELES_RETIRADOS_GRAFICOS,
} from "./panelesGraficos";
import { PANEL_TIPO_GRAFICO } from "./laminas/selectores/panelesSelectores";
import { resolveLibraryReturnFocus } from "./useLibraryDialogA11y";

const featureDir = path.dirname(fileURLToPath(import.meta.url));

function read(relativePath: string): string {
  return fs.readFileSync(path.join(featureDir, relativePath), "utf8");
}

function cssRuleBodies(source: string, selector: string): string[] {
  const normalizeSelector = (value: string) => value
    .replace(/\s*>\s*/g, ">")
    .replace(/\s+/g, " ")
    .trim();
  const expected = normalizeSelector(selector);
  return [...source.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter((match) => match[1].split(",").map(normalizeSelector).includes(expected))
    .map((match) => match[2]);
}

function hasCssDeclaration(body: string, property: string, value: string): boolean {
  return body.split(";").some((declaration) => {
    const separator = declaration.indexOf(":");
    if (separator < 0) return false;
    return declaration.slice(0, separator).trim() === property &&
      declaration.slice(separator + 1).trim() === value;
  });
}

describe("bibliotecas de Gráficos como paneles direccionables", () => {
  it("declara ids estables y los registra en Procesamiento", () => {
    // G10 (2026-11-14): la Biblioteca de modelos se retiró; G15 (19-12): la de graficadores también. Sus ids no se
    // declaran: abren los selectores de tipo (ver panelRetiradoBiblioteca.test.tsx).
    const ids = PANELES_GRAFICOS.map((p) => p.id);
    expect(ids).not.toContain("biblioteca-slides");
    expect(ids).not.toContain("biblioteca-graficadores");
    expect(PANELES_RETIRADOS_GRAFICOS["biblioteca-graficadores"]).toBe(PANEL_TIPO_GRAFICO);
    // Procesamiento suma también los paneles de Carga; los de Gráficos siguen todos.
    expect(PANELES_POR_MODULO.procesamiento).toEqual(expect.arrayContaining([...PANELES_GRAFICOS]));
  });

  it("abre uno solo y preserva todos los otros params al abrir o cerrar", () => {
    const initial = "?modo=edicion&seccion=graficos&pestana=contenido&foco=slide-7&origen=qa";
    const withSlides = searchConPanel(initial, PANEL_ESTRUCTURA_LAMINAS);

    expect(withSlides).toBe(
      `${initial}&panel=${PANEL_ESTRUCTURA_LAMINAS.id}`,
    );
    expect(panelAbiertoEn(withSlides, PANEL_ESTRUCTURA_LAMINAS)).toBe(true);
    expect(panelAbiertoEn(withSlides, PANEL_TIPO_GRAFICO)).toBe(false);

    const withGrafico = searchConPanel(withSlides, PANEL_TIPO_GRAFICO);
    expect(withGrafico).toBe(`${initial}&panel=${PANEL_TIPO_GRAFICO.id}`);
    expect(searchSinPanel(withGrafico, PANEL_TIPO_GRAFICO)).toBe(initial);
  });

  it("mantiene un solo host y ya no monta un catálogo de graficadores aparte", () => {
    const host = read("GraficosLibrariesHost.tsx");
    const page = read("GraficosPage.tsx");

    expect(host).not.toMatch(/usePanelDireccionable\(/);
    expect(host).not.toMatch(/PANEL_BIBLIOTECA_SLIDES|<SlidePicker\b|<GraficadorPicker\b|openGraficadoresLibrary/);
    // El enlace viejo cambia al panel que lo reemplaza antes de pintar las pestañas.
    expect(host).toContain("searchDePanelRetirado(location.search)");
    // Un solo host envuelve las pestañas del editor (el Editor anterior se retiró: sólo Láminas).
    expect(page.match(/<GraficosLibrariesHost>/g)).toHaveLength(1);
    const hostBody = page.slice(page.indexOf("<GraficosLibrariesHost>"), page.indexOf("</GraficosLibrariesHost>"));
    expect(hostBody).not.toMatch(/<EditorShell\b/);
    expect(hostBody).toMatch(/<LaminasWorkbench\b/);
  });

  it("conserva el ref capturado del retorno de foco hasta cerrar", () => {
    const helper = read("useLibraryDialogA11y.ts");
    expect(helper).not.toContain("onAfterClose");
    expect(helper).toContain(
      "capturedReturnFocusRef.current = returnFocusRef ?? null;",
    );
    expect(helper).toContain(
      "[cancelAutofocus, cancelReturn, returnFocusRef, searchRef]",
    );
    expect(helper).toContain(
      "capturedReturnFocusRef.current?.current ?? null",
    );
  });

  it("no devuelve foco sobre otro modal", () => {
    const helper = read("useLibraryDialogA11y.ts");

    expect(helper).toContain(
      `'[role="dialog"][aria-modal="true"][data-state="open"]'`,
    );
    expect(helper).toContain("document.querySelector(OPEN_MODAL_DIALOG_SELECTOR)");
    expect(helper).toContain("closingCycle !== openCycleRef.current");
  });

  it("preserva solo args compatibles al cambiar de modelo", () => {
    const meta: GraficadorMetadata = {
      name: "p_nuevo",
      titulo_humano: "Nuevo",
      descripcion: "Modelo de prueba",
      icono_ui: "BarChart",
      args: [
        { name: "variable", label: "Variable", tipo_input: "variable", grupo: "datos" },
        { name: "mostrar", label: "Mostrar", tipo_input: "bool", grupo: "estilo" },
        { name: "titulo", label: "Título", tipo_input: "string", grupo: "textos" },
      ],
      args_extra: [],
    };

    expect(compatibleGraficadorRef(meta, {
      graficador: "p_anterior",
      args: { variable: "p1", mostrar: false, titulo: null, obsoleto: "fuera" },
    })).toEqual({
      graficador: "p_nuevo",
      args: { variable: "p1", mostrar: false, titulo: null },
    });
  });

  it("describe consulta como revisión sin ocultar requisitos previos", () => {
    const ready: GraficadorMetadata = {
      name: "p_listo",
      titulo_humano: "Listo",
      descripcion: "Modelo de prueba",
      icono_ui: "BarChart",
      args: [],
      args_extra: [],
    };

    expect(graficadorAvailabilityLabel(ready, true, true)).toBe("Listo para revisar");
    expect(graficadorAvailabilityLabel(ready, true, false)).toBe("Listo para insertar");
    expect(graficadorAvailabilityLabel({
      ...ready,
      requisito: "dimensiones",
    }, false, true)).toBe("Requiere dimensiones");
    expect(graficadorAvailabilityLabel({
      ...ready,
      available: false,
    }, true, true)).toBe("No disponible");
  });

  it("resuelve el retorno dentro del orden anterior, trigger y ancla", () => {
    const connected = (id: string) => ({ id, isConnected: true }) as unknown as HTMLElement;
    const disconnected = (id: string) => ({ id, isConnected: false }) as unknown as HTMLElement;
    const previous = connected("previous");
    const requested = connected("requested");
    const fallback = connected("fallback");

    expect(resolveLibraryReturnFocus(previous, requested, fallback)).toBe(previous);
    expect(resolveLibraryReturnFocus(disconnected("previous"), requested, fallback)).toBe(requested);
    expect(resolveLibraryReturnFocus(null, disconnected("requested"), fallback)).toBe(fallback);
  });
});
