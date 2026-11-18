// @vitest-environment happy-dom
// Configuración desde el selector de proyectos: no se monta hasta el primer clic; al cerrarse sigue en el DOM con
// data-state="closed" mientras corre su salida, desaparece después, el foco vuelve al botón y reabrir funciona.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("../api/client", async (importOriginal) => {
  const real = await importOriginal<typeof import("../api/client")>();
  return { ...real, apiConnectionsList: vi.fn(() => new Promise(() => {})) };
});
vi.mock("../features/home/HomePage", () => ({ PULSO_FULL_NAME: "Prosecnur" }));
vi.mock("./theme.css", () => ({}));

import { ChooserChrome } from "./BootChrome";

let host: HTMLDivElement;
let root: Root;

const dialogo = () => document.querySelector<HTMLElement>(".home-settings-dialog");
const boton = () =>
  Array.from(host.querySelectorAll<HTMLButtonElement>(".boot-footer-btn")).find((b) => b.textContent === "Configuración");

async function esperarCarga() {
  for (let i = 0; i < 20 && !dialogo(); i += 1) {
    await act(async () => {
      await vi.dynamicImportSettled();
    });
  }
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root.render(<ChooserChrome hasElectron={false} />));
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe("ChooserChrome deja correr la salida de Configuración", () => {
  test("abrir, cerrar, salida, foco de vuelta y reabrir", async () => {
    expect(dialogo()).toBeNull();
    const disparador = boton();
    expect(disparador).toBeDefined();
    disparador?.focus();
    act(() => disparador?.click());
    await esperarCarga();
    expect(dialogo()?.dataset.state).toBe("open");

    vi.useFakeTimers();
    act(() => document.querySelector<HTMLButtonElement>(".home-settings-close")?.click());
    expect(dialogo()?.dataset.state).toBe("closed");
    act(() => vi.advanceTimersByTime(400));
    expect(dialogo()).toBeNull();
    expect(document.activeElement).toBe(disparador);

    act(() => disparador?.click());
    expect(dialogo()?.dataset.state).toBe("open");
  });
});
