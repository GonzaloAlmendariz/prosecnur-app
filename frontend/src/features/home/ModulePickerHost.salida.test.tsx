// @vitest-environment happy-dom
// "Agregar módulo" no desaparece en seco: al cerrarse el panel el diálogo sigue en el DOM con data-state="closed"
// mientras corre su salida y se retira con animationend o, si no llega, por el respaldo por tiempo.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useNavigate, type NavigateFunction } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("../project/ProjectModulesContext", () => ({
  useProjectModules: () => ({ addedSlugs: [], addModule: () => {} }),
}));
vi.mock("./ModuleCarousel", () => ({ ModuleCarousel: () => <div data-testid="deck" /> }));

import { ModulePickerHost, SALIDA_PICKER_RESPALDO_MS } from "./ModulePickerHost";

let host: HTMLDivElement;
let root: Root;
let navegar: NavigateFunction = () => {};

function Navegador() {
  navegar = useNavigate();
  return null;
}

const dialogo = () => document.querySelector<HTMLElement>(".home-picker-overlay");

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() =>
    root.render(
      <MemoryRouter initialEntries={["/"]}>
        <Navegador />
        <ModulePickerHost />
      </MemoryRouter>,
    ),
  );
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe("ModulePickerHost deja correr la salida", () => {
  test("cerrado desde el inicio no monta nada", () => {
    expect(dialogo()).toBeNull();
  });

  test("al cerrar sigue en el DOM como closed y se retira al pasar el respaldo", () => {
    act(() => navegar("/?panel=modulos"));
    expect(dialogo()?.dataset.state).toBe("open");

    act(() => navegar("/"));
    expect(dialogo()?.dataset.state).toBe("closed");

    act(() => vi.advanceTimersByTime(SALIDA_PICKER_RESPALDO_MS + 50));
    expect(dialogo()).toBeNull();
  });

  test("Escape cierra y animationend del propio diálogo termina la salida", () => {
    act(() => navegar("/?panel=modulos"));
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(dialogo()?.dataset.state).toBe("closed");
    act(() => {
      document.querySelector('[data-testid="deck"]')?.dispatchEvent(new Event("animationend", { bubbles: true }));
    });
    expect(dialogo()).not.toBeNull();
    act(() => {
      dialogo()?.dispatchEvent(new Event("animationend", { bubbles: true }));
    });
    expect(dialogo()).toBeNull();
  });

  test("reabrir durante la salida la conserva abierta", () => {
    act(() => navegar("/?panel=modulos"));
    act(() => navegar("/"));
    act(() => navegar("/?panel=modulos"));
    act(() => vi.advanceTimersByTime(SALIDA_PICKER_RESPALDO_MS * 3));
    expect(dialogo()?.dataset.state).toBe("open");
  });
});
