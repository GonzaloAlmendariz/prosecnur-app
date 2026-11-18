// @vitest-environment happy-dom
// Un aviso que se cierra no desaparece en seco: sigue montado con data-state="closed" mientras corre su salida, se
// desmonta al terminar la animación y, si animationend no llega, un respaldo por tiempo lo retira igual. El cierre
// automático se pausa mientras el puntero está encima.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { Toaster } from "./Toaster";
import { toast, useToasterStore } from "./toasterStore";

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  useToasterStore.getState().limpiar();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root.render(<Toaster />));
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useToasterStore.getState().limpiar();
  vi.useRealTimers();
});

const tarjetas = () => Array.from(host.querySelectorAll<HTMLElement>(".pulso-toast"));

describe("salida de los avisos", () => {
  test("al cerrarse sigue montado con data-state=closed y se desmonta cuando termina la animación", () => {
    let id = "";
    act(() => {
      id = toast.info("Proyecto guardado", { duracion: 0 });
    });
    expect(tarjetas()).toHaveLength(1);
    expect(tarjetas()[0].dataset.state).toBe("open");

    act(() => toast.cerrar(id));
    expect(useToasterStore.getState().toasts).toHaveLength(0);
    expect(tarjetas()).toHaveLength(1);
    expect(tarjetas()[0].dataset.state).toBe("closed");
    expect(tarjetas()[0].getAttribute("aria-hidden")).toBe("true");

    act(() => {
      tarjetas()[0].dispatchEvent(new Event("animationend", { bubbles: true }));
    });
    expect(tarjetas()).toHaveLength(0);
  });

  test("si animationend no llega, el respaldo por tiempo lo retira igual", () => {
    let id = "";
    act(() => {
      id = toast.aviso("Hay filas sin código", { duracion: 0 });
    });
    act(() => toast.cerrar(id));
    expect(tarjetas()).toHaveLength(1);

    act(() => vi.advanceTimersByTime(100));
    expect(tarjetas()).toHaveLength(1);

    act(() => vi.advanceTimersByTime(400));
    expect(tarjetas()).toHaveLength(0);
  });

  test("el que sale conserva su lugar y los que quedan siguen abiertos", () => {
    let primero = "";
    act(() => {
      primero = toast.info("Primero", { duracion: 0 });
      toast.info("Segundo", { duracion: 0 });
    });
    act(() => toast.cerrar(primero));
    const textos = tarjetas().map((t) => `${t.querySelector("strong")?.textContent}:${t.dataset.state}`);
    expect(textos).toEqual(["Segundo:open", "Primero:closed"]);
  });

  test("el cierre automático se pausa con el puntero encima y sigue al salir", () => {
    act(() => {
      toast.exito("Base cargada", { duracion: 1000 });
    });
    const tarjeta = tarjetas()[0];

    act(() => vi.advanceTimersByTime(400));
    act(() => {
      tarjeta.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, relatedTarget: document.body }));
    });
    act(() => vi.advanceTimersByTime(5000));
    expect(useToasterStore.getState().toasts).toHaveLength(1);
    expect(tarjetas()[0].dataset.state).toBe("open");

    act(() => {
      tarjeta.dispatchEvent(new MouseEvent("mouseout", { bubbles: true, relatedTarget: document.body }));
    });
    act(() => vi.advanceTimersByTime(500));
    expect(useToasterStore.getState().toasts).toHaveLength(1);
    act(() => vi.advanceTimersByTime(200));
    expect(useToasterStore.getState().toasts).toHaveLength(0);
    expect(tarjetas()[0]?.dataset.state).toBe("closed");
  });
});
