// @vitest-environment happy-dom
/**
 * W10 y W16 (QA en ACNURCG, 16/11). A 1024x600 la lista de Control mide 432 px de 378: la pestaña activa quedaba
 * medio cortada contra el borde del rail y Conciliación, oculta sin señal. El rail lleva la pestaña activa a la vista
 * al montar y al cambiar (lo mínimo, suave salvo con movimiento reducido) y marca el borde que corta pestañas.
 * El nombre accesible de cada pestaña es su nombre, sin la paráfrasis del catálogo.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import type { MonitoreoState } from "../../../../../api/client";
import { RailTerritorial } from "./ChromeTerritorial";
import { bordesConMas, opcionesParaLlevarALaVista, pestanasDelRail } from "./modeloDelRail";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const CON_OCURRENCIAS = { config: { territorial: { field_occurrences: { enabled: true } } } } as unknown as MonitoreoState;

let host: HTMLDivElement;
let root: Root;
let llevadas: Array<{ id: string; opciones: unknown }>;
let reducido = false;

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  llevadas = [];
  reducido = false;
  vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(function (this: Element, opciones?: boolean | ScrollIntoViewOptions) {
    llevadas.push({ id: this.id, opciones });
  });
  vi.spyOn(window, "matchMedia").mockImplementation((consulta: string) => ({
    matches: reducido && consulta.includes("prefers-reduced-motion"),
    media: consulta,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  }) as MediaQueryList);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

const pintar = (pestana: string) => act(() => {
  root.render(
    <RailTerritorial
      seccion="control"
      pestana={pestana}
      pestanas={pestanasDelRail("control", CON_OCURRENCIAS, null)}
      corte="16/11 10:00"
      onCambioPestana={() => undefined}
    />,
  );
});

describe("el rail lleva la pestaña activa a la vista (W10)", () => {
  test("al montar y al cambiar, con block nearest y suave", () => {
    pintar("anulaciones");
    expect(llevadas.at(-1)).toEqual({ id: "monitoreo-control-tab-anulaciones", opciones: { block: "nearest", inline: "nearest", behavior: "smooth" } });
    pintar("conciliacion");
    expect(llevadas.at(-1)?.id).toBe("monitoreo-control-tab-conciliacion");
  });

  test("vuelve a llevarla cuando el estado suma pestañas al rail y la empuja hacia abajo", () => {
    const conPestanas = (state: MonitoreoState | null) => act(() => {
      root.render(
        <RailTerritorial seccion="control" pestana="conciliacion" pestanas={pestanasDelRail("control", state, null)} corte="" onCambioPestana={() => undefined} />,
      );
    });
    conPestanas(null);
    const antes = llevadas.length;
    conPestanas(CON_OCURRENCIAS);
    expect(llevadas.length).toBe(antes + 1);
    expect(llevadas.at(-1)?.id).toBe("monitoreo-control-tab-conciliacion");
  });

  test("sin animación con movimiento reducido", () => {
    reducido = true;
    pintar("subsanaciones");
    expect(llevadas.at(-1)?.opciones).toMatchObject({ behavior: "auto" });
    expect(opcionesParaLlevarALaVista(false).behavior).toBe("smooth");
  });

  test("marca el borde que corta pestañas", () => {
    expect(bordesConMas({ scrollTop: 0, scrollHeight: 432, clientHeight: 378 })).toEqual({ arriba: false, abajo: true });
    expect(bordesConMas({ scrollTop: 54, scrollHeight: 432, clientHeight: 378 })).toEqual({ arriba: true, abajo: false });
    expect(bordesConMas({ scrollTop: 20, scrollHeight: 432, clientHeight: 378 })).toEqual({ arriba: true, abajo: true });
    expect(bordesConMas({ scrollTop: 0, scrollHeight: 300, clientHeight: 300 })).toEqual({ arriba: false, abajo: false });
    // En el DOM: la lista lleva la marca que la hoja funde, y la cambia al desplazarse (happy-dom no maqueta: las
    // medidas de 1024x600 se ponen a mano).
    pintar("bandeja");
    const lista = host.querySelector<HTMLElement>(".pulso-context-tab-list");
    if (!lista) throw new Error("sin lista de pestañas");
    let arriba = 0;
    Object.defineProperty(lista, "scrollHeight", { configurable: true, get: () => 432 });
    Object.defineProperty(lista, "clientHeight", { configurable: true, get: () => 378 });
    Object.defineProperty(lista, "scrollTop", { configurable: true, get: () => arriba });
    act(() => { lista.dispatchEvent(new Event("scroll")); });
    expect([lista.hasAttribute("data-mas-arriba"), lista.hasAttribute("data-mas-abajo")]).toEqual([false, true]);
    arriba = 54;
    act(() => { lista.dispatchEvent(new Event("scroll")); });
    expect([lista.hasAttribute("data-mas-arriba"), lista.hasAttribute("data-mas-abajo")]).toEqual([true, false]);
  });
});

describe("el nombre accesible de cada pestaña es su nombre (W16)", () => {
  test("sin la paráfrasis del catálogo", () => {
    pintar("bandeja");
    const nombres = [...host.querySelectorAll('[role="tab"]')].map((tab) => tab.getAttribute("aria-label"));
    expect(nombres).toContain("Bandeja");
    expect(nombres).toContain("Anulaciones");
    expect(nombres.join("|")).not.toMatch(/Qué reviso hoy/);
    for (const nombre of nombres) expect(nombre).not.toMatch(/\. /);
  });
});

describe("la hoja funde el borde que corta y deja la activa fuera del fundido (W10)", () => {
  const css = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "chromeTerritorial.css"), "utf8");
  test("una máscara por borde marcado y margen de desplazamiento igual al fundido", () => {
    for (const marca of ["[data-mas-abajo]", "[data-mas-arriba]", "[data-mas-arriba][data-mas-abajo]"]) {
      expect(css).toContain(`.pulso-context-tab-list${marca} {\n  mask-image: linear-gradient(`);
    }
    const fundido = /black calc\(100% - (\d+)px\), transparent\);/.exec(css)?.[1];
    expect(fundido).toBeDefined();
    expect(css).toMatch(new RegExp(`\\.pulso-context-tab-item \\{\\s*scroll-margin-block: ${fundido}px;`));
  });
});
