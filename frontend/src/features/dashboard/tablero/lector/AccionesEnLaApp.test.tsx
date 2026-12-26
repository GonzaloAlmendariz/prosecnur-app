// @vitest-environment happy-dom
/**
 * Acciones de la cabecera en la Vista previa: solo Pantalla completa, en su ícono (Gonzalo, 2026-12-22). Vistas se
 * conserva para el tablero que ya tiene vistas guardadas y para su dirección.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { normalizarTablero } from "../modelo/normalizar";
import type { Pagina, Tablero } from "../modelo/tipos";
import { AccionesEnLaApp } from "./AccionesEnLaApp";

const PAGINA: Pagina = { id: "p1", nombre: "Resultados", icono: "", base_datos: null, filtro: null, bloques: [] };

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  Object.defineProperty(document, "fullscreenEnabled", { configurable: true, value: true });
  document.documentElement.requestFullscreen ??= async () => {};
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  Reflect.deleteProperty(document, "fullscreenEnabled");
});

function nombres(tablero: Tablero): string[] {
  act(() =>
    root.render(
      <MemoryRouter>
        <AccionesEnLaApp tablero={tablero} pagina={PAGINA} filtro={[]} rotulo={(v) => v} categoria={() => null} />
      </MemoryRouter>,
    ),
  );
  return [...host.querySelectorAll("button")].map((b) => b.getAttribute("aria-label") ?? b.textContent ?? "");
}

describe("acciones de la cabecera", () => {
  it("un tablero de pocas páginas y sin vistas lleva solo Pantalla completa, sin rótulo a la vista", () => {
    expect(nombres({ ...normalizarTablero({}), paginas: [PAGINA, { ...PAGINA, id: "p2" }] })).toEqual(["Pantalla completa"]);
    expect(host.textContent).toBe("");
  });

  it("con vistas guardadas, el botón Vistas se conserva", () => {
    const tablero: Tablero = { ...normalizarTablero({}), vistas: [{ id: "v1", nombre: "Mujeres", pagina: "p1", filtro: [] }] };
    expect(nombres(tablero).some((n) => n.includes("Vistas"))).toBe(true);
  });
});
