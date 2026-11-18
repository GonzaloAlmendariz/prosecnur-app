// @vitest-environment happy-dom
// Configuración abierta por dirección: no se monta antes de la primera apertura; al cerrarse por URL el diálogo sigue
// en el DOM con data-state="closed" mientras corre su salida y desaparece después; reabrir vuelve a pintarlo abierto.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useNavigate, type NavigateFunction } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("../../api/client", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../api/client")>();
  return { ...real, apiConnectionsList: vi.fn(() => new Promise(() => {})) };
});
vi.mock("./HomePage", () => ({ PULSO_FULL_NAME: "Prosecnur" }));
// Sin chunk diferido: el anfitrión pinta el diálogo real de inmediato.
vi.mock("../../lib/lazyWithReload", async () => {
  const { default: ConfiguracionDialogo } = await import("./ConfiguracionDialogo");
  return { lazyWithReload: () => ConfiguracionDialogo };
});

import { ConfiguracionHost } from "./ConfiguracionHost";

let host: HTMLDivElement;
let root: Root;
let navegar: NavigateFunction = () => {};

function Navegador() {
  navegar = useNavigate();
  return null;
}

const dialogo = () => document.querySelector<HTMLElement>(".home-settings-dialog");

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
        <ConfiguracionHost />
      </MemoryRouter>,
    ),
  );
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe("ConfiguracionHost deja correr la salida", () => {
  test("antes de la primera apertura no monta nada", () => {
    expect(dialogo()).toBeNull();
  });

  test("abrir, cerrar por dirección, salida y reabrir", () => {
    act(() => navegar("/?panel=configuracion"));
    expect(dialogo()?.dataset.state).toBe("open");

    act(() => navegar("/"));
    expect(dialogo()?.dataset.state).toBe("closed");

    act(() => vi.advanceTimersByTime(400));
    expect(dialogo()).toBeNull();
    expect(document.querySelector(".home-settings-backdrop")).toBeNull();

    act(() => navegar("/?panel=configuracion"));
    expect(dialogo()?.dataset.state).toBe("open");
  });

  test("Escape cierra y la salida termina con animationend", () => {
    act(() => navegar("/?panel=configuracion"));
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(dialogo()?.dataset.state).toBe("closed");
    act(() => {
      dialogo()?.dispatchEvent(new Event("animationend", { bubbles: true }));
    });
    expect(dialogo()).toBeNull();
  });
});
