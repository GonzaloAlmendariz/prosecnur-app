// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { CifrasPestana } from "../features/analitica/CifrasPestana";
import { olvidarCifrasVistas } from "./CifraQueCuenta";
import { SectionPillbar } from "./SectionPillbar";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let pendientes = new Map<number, FrameRequestCallback>();
let siguienteId = 1;
function cuadro(ahora: number) {
  const lote = [...pendientes.values()];
  pendientes = new Map();
  act(() => {
    for (const cb of lote) cb(ahora);
  });
}

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  olvidarCifrasVistas();
  pendientes = new Map();
  siguienteId = 1;
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    const id = siguienteId++;
    pendientes.set(id, cb);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => {
    pendientes.delete(id);
  });
  vi.spyOn(window, "matchMedia").mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const pintarBarra = (pendientesDeControl: number) =>
  act(() => {
    root.render(
      <MemoryRouter>
        <SectionPillbar
          modulo="monitoreo"
          seccionActiva="avance"
          ariaLabel="Secciones"
          items={[{ id: "control", label: "Control", href: "/monitoreo?seccion=control", pendientes: pendientesDeControl }]}
        />
      </MemoryRouter>,
    );
  });

describe("cifras que cuentan en el chrome", () => {
  test("la insignia aparece quieta, cuenta al cambiar y deja el mismo texto", () => {
    pintarBarra(50);
    const insignia = () => host.querySelector<HTMLElement>(".pulso-phase-pill-badge")!;
    expect(insignia().textContent).toBe("50");
    expect(insignia().getAttribute("aria-hidden")).toBe("true");
    expect(pendientes.size).toBe(0);
    pintarBarra(80);
    cuadro(0);
    cuadro(120);
    const intermedio = Number(insignia().textContent);
    expect(intermedio).toBeGreaterThan(50);
    expect(intermedio).toBeLessThan(80);
    cuadro(1000);
    expect(insignia().textContent).toBe("80");
    expect(host.querySelector("a")?.getAttribute("aria-label")).toBe("Control. 80 pendientes");
  });

  test("las cifras de pestaña quedan quietas al montar y cuentan al cambiar; lo que no es cifra queda igual", () => {
    const pintar = (respuestas: string) =>
      act(() => {
        root.render(
          <CifrasPestana
            ariaLabel="Cifras de Datos"
            cifras={[
              { etiqueta: "Respuestas", valor: respuestas },
              { etiqueta: "Código", valor: "007" },
              { etiqueta: "Bases", valor: 1 },
            ]}
          />,
        );
      });
    pintar("1,283");
    expect(pendientes.size).toBe(0);
    const valores = () => [...host.querySelectorAll(".analitica-cifra-valor")].map((n) => n.textContent);
    expect(valores()).toEqual(["1,283", "007", "1"]);
    pintar("1,400");
    cuadro(0);
    cuadro(100);
    const medio = Number((valores()[0] ?? "").replace(",", ""));
    expect(medio).toBeGreaterThan(1283);
    expect(medio).toBeLessThan(1400);
    cuadro(1000);
    expect(valores()).toEqual(["1,400", "007", "1"]);
  });
});
