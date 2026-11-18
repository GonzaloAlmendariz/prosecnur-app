// @vitest-environment happy-dom
/**
 * El dock cambia de módulo con una transición de vista (la píldora activa se
 * desliza) y el logotipo vuelve al Home recogiendo la página en su tarjeta.
 * Los clics con modificador quedan para el navegador. El deslizamiento se mira
 * en el navegador: happy-dom no pinta.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { DOCK_GEOMETRIA_POR_DEFECTO } from "./moduleDockModel";
import { instalarSimulacroDeTransicion, retirarSimulacroDeTransicion } from "./transicionDeVista.simulacro";

vi.mock("./useCupoDelDock", () => ({
  useCupoDelDock: () => ({ cupo: 1000, geometria: DOCK_GEOMETRIA_POR_DEFECTO }),
}));

vi.mock("../features/project/ProjectModulesContext", () => ({
  useProjectModules: () => ({
    addedSlugs: ["procesamiento", "monitoreo", "hojas-ruta"],
  }),
}));

const { ModuleSwitcher } = await import("./Layout");

let host: HTMLDivElement;
let root: Root;

function Ruta() {
  return <output data-ruta>{useLocation().pathname}</output>;
}

function montar(ruta: string) {
  act(() =>
    root.render(
      <MemoryRouter initialEntries={[ruta]}>
        <ModuleSwitcher />
        <Ruta />
      </MemoryRouter>,
    ),
  );
}

function ruta(): string {
  return host.querySelector("[data-ruta]")?.textContent ?? "";
}

function tile(nombre: string): HTMLAnchorElement {
  const enlace = host.querySelector<HTMLAnchorElement>(`a[aria-label="${nombre}"]`);
  if (!enlace) throw new Error(`sin tile ${nombre}`);
  return enlace;
}

function clic(elemento: HTMLElement, init: MouseEventInit = {}): MouseEvent {
  const evento = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...init });
  act(() => {
    elemento.dispatchEvent(evento);
  });
  return evento;
}

function simularSoporte() {
  return instalarSimulacroDeTransicion();
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal("matchMedia", (consulta: string) => ({
    matches: false,
    media: consulta,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  retirarSimulacroDeTransicion();
  delete document.documentElement.dataset.transicionVista;
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("dock y transición de vista", () => {
  test("sin soporte: el clic cambia de módulo como antes", () => {
    montar("/monitoreo");
    const destino = host.querySelector<HTMLAnchorElement>('a.pulso-module-tile:not(.is-current):not(.pulso-module-tile-add)');
    expect(destino).not.toBeNull();
    const href = destino?.getAttribute("href") ?? "";
    if (destino) clic(destino);
    expect(ruta()).toBe(href);
  });

  test("con soporte: el cambio de módulo corre dentro de la transición", async () => {
    const { llamadas, terminar } = simularSoporte();
    montar("/monitoreo");
    const destino = host.querySelector<HTMLAnchorElement>('a.pulso-module-tile:not(.is-current):not(.pulso-module-tile-add)');
    const href = destino?.getAttribute("href") ?? "";
    if (destino) clic(destino);
    expect(llamadas()).toBe(1);
    expect(document.documentElement.dataset.transicionVista).toBe("cambia-modulo");
    expect(ruta()).toBe(href);
    await act(async () => {
      terminar();
      await Promise.resolve();
    });
    await vi.waitFor(() => expect(document.documentElement.dataset.transicionVista).toBeUndefined());
  });

  test.each([
    ["cmd", { metaKey: true }],
    ["ctrl", { ctrlKey: true }],
    ["shift", { shiftKey: true }],
  ])("con %s el clic no se intercepta", (_nombre, init) => {
    const { llamadas } = simularSoporte();
    montar("/monitoreo");
    const destino = host.querySelector<HTMLAnchorElement>('a.pulso-module-tile:not(.is-current):not(.pulso-module-tile-add)');
    if (destino) clic(destino, init);
    expect(llamadas()).toBe(0);
    expect(document.documentElement.dataset.transicionVista).toBeUndefined();
  });

  test("el tile del módulo actual no abre transición", () => {
    const { llamadas } = simularSoporte();
    montar("/monitoreo");
    clic(tile(host.querySelector<HTMLAnchorElement>("a.is-current")?.getAttribute("aria-label") ?? ""));
    expect(llamadas()).toBe(0);
  });
});
