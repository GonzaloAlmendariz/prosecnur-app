// @vitest-environment happy-dom
// La Ficha del estudio no desaparece en seco: al cerrarse el panel el Host sigue montándola mientras corre la salida
// del diálogo, y un respaldo por tiempo la desmonta si esa animación no llega a correr.
import { act, Suspense } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

let abierto = false;
vi.mock("../../lib/navegacion/paneles", () => ({
  usePanelDireccionable: () => ({ abierto }),
}));
vi.mock("./FichaDelEstudio", () => ({
  default: () => <div data-testid="ficha" />,
}));

import { FichaDelEstudioHost, SALIDA_FICHA_RESPALDO_MS } from "./FichaDelEstudioHost";

let host: HTMLDivElement;
let root: Root;

async function pintar(valor: boolean) {
  abierto = valor;
  await act(async () => {
    root.render(
      <Suspense fallback={null}>
        <FichaDelEstudioHost />
      </Suspense>,
    );
  });
}

const ficha = () => document.querySelector('[data-testid="ficha"]');

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  abierto = false;
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe("salida de la Ficha del estudio", () => {
  test("cerrada desde el inicio no monta nada", async () => {
    await pintar(false);
    expect(ficha()).toBeNull();
  });

  test("al cerrarse el panel sigue montada durante la salida y se desmonta al terminar el plazo", async () => {
    await pintar(true);
    expect(ficha()).not.toBeNull();

    await pintar(false);
    expect(ficha()).not.toBeNull();

    await act(async () => {
      vi.advanceTimersByTime(SALIDA_FICHA_RESPALDO_MS - 50);
    });
    expect(ficha()).not.toBeNull();

    await act(async () => {
      vi.advanceTimersByTime(100);
    });
    expect(ficha()).toBeNull();
  });

  test("reabrir durante la salida la conserva", async () => {
    await pintar(true);
    await pintar(false);
    await pintar(true);
    await act(async () => {
      vi.advanceTimersByTime(SALIDA_FICHA_RESPALDO_MS * 3);
    });
    expect(ficha()).not.toBeNull();
  });
});
