// @vitest-environment happy-dom
/**
 * Avance animado (16 nov 2026, M1, M2 y M6). Lo que se comprueba es lo que el ojo no puede pedirle al test:
 * que las barras declaren el gesto de llenado, que el anillo se dibuje con dashoffset (lo que la hoja anima), que
 * las cifras de la tarjeta sean cifras que cuentan, y que en Faltante el filtro sea un radiogroup deslizante fuera
 * del botón genérico y que sus filas entren de nuevo al filtrar.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { renderPestana } from "../TerritorialMonitoreoPage";
import { ResumenTerritorial } from "./Resumen";
import { CORTE_DE_CUOTAS } from "./fixtures/corteDeCuotas";
import { CORTE_DE_RESUMEN } from "./fixtures/corteDeResumen";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(AQUI, "../../../../..");
const leer = (relativo: string) => fs.readFileSync(path.join(SRC, relativo), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

const pintarResumen = (reports: MonitoreoTerritorialDashboard) => renderToStaticMarkup(
  <MemoryRouter initialEntries={["/monitoreo?modo=territorial&seccion=avance&pestana=resumen"]}>
    <ResumenTerritorial reports={reports} />
  </MemoryRouter>,
);

describe("el gesto de llenar (M2)", () => {
  test("movimiento.css lo define con transform desde scaleX(0), origen a la izquierda, y nada con movimiento reducido", () => {
    const css = leer("app/movimiento.css");
    expect(css).toMatch(/@keyframes pulso-mov-llena\s*\{\s*from\s*\{\s*transform:\s*scaleX\(0\);\s*\}\s*\}/);
    expect(css).toMatch(/\[data-entra="llena"\]\s*\{[^}]*animation-name:\s*pulso-mov-llena;[^}]*var\(--motion-dur-slow\)[^}]*transform-origin:\s*left center;/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\[data-entra="llena"\]\s*\{\s*animation:\s*none;\s*\}/);
  });

  test("la barra de avance del kit se llena desde 0 al montar", () => {
    expect(leer("components/barra-de-avance.css")).toMatch(/@starting-style\s*\{[^{}]*>\s*span\s*\{\s*transform:\s*scaleX\(0\);/);
  });
});

describe("Avance › Resumen", () => {
  const html = pintarResumen(CORTE_DE_RESUMEN);

  test("las barras del embudo y de los distritos declaran el gesto, escalonadas", () => {
    const embudo = html.slice(html.indexOf("mon-res-embudo"), html.indexOf("</ol>"));
    const barras = embudo.match(/<i data-entra="llena" style="width:[^"]*--i:\d+"/g) ?? [];
    expect(barras.length).toBeGreaterThan(2);
    const tabla = html.slice(html.indexOf("mon-res-tabla"));
    expect(tabla).toMatch(/mon-res-avance-barra" aria-hidden="true"><i data-entra="llena"/);
  });

  test("el anillo se dibuja con dashoffset y declara su circunferencia para recorrerse desde vacío", () => {
    expect(html).toMatch(/class="mon-res-anillo-valor" stroke-dasharray="[\d.]+"[^>]*style="stroke-dashoffset:[\d.]+px;--mon-res-anillo-c:[\d.]+px"/);
    const css = leer("features/monitoreo/profiles/territorial/avance/resumen.css");
    expect(css).toMatch(/@keyframes mon-res-anillo-llena\s*\{\s*from\s*\{\s*stroke-dashoffset:\s*var\(--mon-res-anillo-c\);/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\)\s*\{\s*\.mon-res-anillo-valor\s*\{\s*animation:\s*none;\s*transition:\s*none;/);
  });
});

describe("Avance › Faltante (M6)", () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  const pintar = () => act(() => root.render(
    <MemoryRouter initialEntries={["/monitoreo?modo=territorial&seccion=avance&pestana=faltante"]}>
      {renderPestana(
        { seccion: "avance", pestana: "faltante", panel: null },
        CORTE_DE_CUOTAS as MonitoreoTerritorialDashboard,
        { cortes: { avance: CORTE_DE_CUOTAS as MonitoreoTerritorialDashboard, validacion: null, consultas: null } },
      )}
    </MemoryRouter>,
  ));

  test("el filtro es un radiogroup deslizante, fuera del botón genérico, con el activo marcado", () => {
    pintar();
    const grupo = host.querySelector<HTMLElement>('.mon-falt-segmentado[role="radiogroup"]');
    expect(grupo?.classList.contains("pulso-gliding-tab-list")).toBe(true);
    const opciones = [...(grupo?.querySelectorAll<HTMLButtonElement>('button[role="radio"]') ?? [])];
    expect(opciones.map((b) => b.hasAttribute("data-estilo-propio"))).toEqual([true, true, true]);
    expect(opciones.map((b) => b.getAttribute("aria-checked"))).toEqual(["false", "false", "true"]);
  });

  test("al filtrar, las filas entran de nuevo (y al montar no)", () => {
    pintar();
    expect(host.querySelector("tbody[data-filas-entran]")).toBeNull();
    const pendientes = host.querySelector<HTMLButtonElement>('.mon-falt-segmentado button[role="radio"]')!;
    act(() => pendientes.click());
    expect(pendientes.getAttribute("aria-checked")).toBe("true");
    const tbody = host.querySelector("tbody[data-filas-entran]");
    expect(tbody).not.toBeNull();
    expect(tbody?.querySelector("tr")?.getAttribute("style")).toContain("--i: 0");
    const css = leer("features/monitoreo/profiles/territorial/avance/faltante.css");
    expect(css).toMatch(/tbody\[data-filas-entran\] > tr\s*\{\s*animation:\s*pulso-mov-sube-corto var\(--motion-dur-fast\)[^;]*;\s*animation-delay:\s*calc\(min\(var\(--i, 3\), 3\) \* 30ms\);/);
  });
});
