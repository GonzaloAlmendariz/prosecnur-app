// @vitest-environment happy-dom
// Configuración no desaparece en seco: al pasar `open` a false, velo y diálogo siguen montados con
// data-state="closed" mientras corre su salida, se desmontan al terminar la animación y, si animationend no llega, un
// respaldo por tiempo los retira igual. El foco vuelve al disparador como antes.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("../../api/client", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../api/client")>();
  return { ...real, apiConnectionsList: vi.fn(() => new Promise(() => {})) };
});

import { GlobalSettingsDialog } from "./GlobalSettingsDialog";

let host: HTMLDivElement;
let root: Root;
let disparador: HTMLButtonElement;

function pintar(open: boolean) {
  act(() =>
    root.render(<GlobalSettingsDialog open={open} notes={[]} pulsoName="Prosecnur" onClose={() => {}} />),
  );
}

const dialogo = () => document.querySelector<HTMLElement>(".home-settings-dialog");
const velo = () => document.querySelector<HTMLElement>(".home-settings-backdrop");

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  disparador = document.createElement("button");
  disparador.textContent = "Configuración";
  document.body.appendChild(disparador);
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  disparador.remove();
  vi.useRealTimers();
});

describe("salida de Configuración", () => {
  test("al cerrarse sigue montada con data-state=closed y se desmonta cuando termina la animación", () => {
    pintar(true);
    expect(dialogo()?.dataset.state).toBe("open");
    expect(velo()?.dataset.state).toBe("open");

    pintar(false);
    expect(dialogo()?.dataset.state).toBe("closed");
    expect(velo()?.dataset.state).toBe("closed");

    // Una animación de un hijo (un spinner) no cierra el diálogo.
    act(() => {
      dialogo()?.querySelector("h3")?.dispatchEvent(new Event("animationend", { bubbles: true }));
    });
    expect(dialogo()).not.toBeNull();

    act(() => {
      dialogo()?.dispatchEvent(new Event("animationend", { bubbles: true }));
    });
    expect(dialogo()).toBeNull();
    expect(velo()).toBeNull();
  });

  test("si animationend no llega, el respaldo por tiempo la retira igual", () => {
    pintar(true);
    pintar(false);
    act(() => vi.advanceTimersByTime(150));
    expect(dialogo()).not.toBeNull();
    act(() => vi.advanceTimersByTime(400));
    expect(dialogo()).toBeNull();
  });

  test("reabrir durante la salida la deja abierta", () => {
    pintar(true);
    pintar(false);
    pintar(true);
    act(() => vi.advanceTimersByTime(1000));
    expect(dialogo()?.dataset.state).toBe("open");
  });

  test("el foco vuelve al disparador al terminar de cerrar", () => {
    disparador.focus();
    pintar(true);
    // Al abrir, el foco va al diálogo y no a la X, para que su globo no tape el título.
    expect(document.activeElement?.getAttribute("role")).toBe("dialog");
    pintar(false);
    act(() => {
      dialogo()?.dispatchEvent(new Event("animationend", { bubbles: true }));
    });
    expect(dialogo()).toBeNull();
    expect(document.activeElement).toBe(disparador);
  });

  test("cerrada desde el inicio no pinta nada", () => {
    pintar(false);
    expect(dialogo()).toBeNull();
    expect(velo()).toBeNull();
  });
});
