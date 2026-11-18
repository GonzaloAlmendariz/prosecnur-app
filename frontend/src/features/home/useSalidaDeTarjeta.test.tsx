// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ANIMACION_DE_SALIDA, RESPALDO_DE_SALIDA_MS, useSalidaDeTarjeta } from "./useSalidaDeTarjeta";

let host: HTMLDivElement;
let root: Root;
let reducido = false;
let iniciar: () => void = () => undefined;

function Tarjeta({ avisar }: { avisar: () => void }) {
  const salida = useSalidaDeTarjeta(avisar);
  iniciar = salida.iniciar;
  return <div data-tarjeta data-saliendo={salida.saliendo ? "" : undefined} onAnimationEnd={salida.alTerminarAnimacion} />;
}

function montar(avisar: () => void) {
  act(() => root.render(<Tarjeta avisar={avisar} />));
  return host.querySelector<HTMLDivElement>("[data-tarjeta]")!;
}

function terminarAnimacion(nodo: HTMLElement, nombre: string) {
  const evento = new Event("animationend", { bubbles: true });
  Object.defineProperty(evento, "animationName", { value: nombre });
  act(() => {
    nodo.dispatchEvent(evento);
  });
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  reducido = false;
  vi.stubGlobal("matchMedia", (consulta: string) => ({
    matches: reducido && consulta.includes("reduce"),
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
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("salida de la tarjeta al quitar un módulo", () => {
  test("no avisa al padre antes de que termine su gesto, y avisa al terminar", () => {
    const avisar = vi.fn();
    const nodo = montar(avisar);
    act(() => iniciar());
    expect(nodo.hasAttribute("data-saliendo")).toBe(true);
    act(() => vi.advanceTimersByTime(RESPALDO_DE_SALIDA_MS - 1));
    expect(avisar).not.toHaveBeenCalled();
    // Otra animación de la tarjeta no cuenta como su salida.
    terminarAnimacion(nodo, "home-mc-in");
    expect(avisar).not.toHaveBeenCalled();
    terminarAnimacion(nodo, ANIMACION_DE_SALIDA);
    expect(avisar).toHaveBeenCalledTimes(1);
    // Si el padre no la retira (un módulo con trabajo vuelve a la lista), no queda invisible.
    expect(nodo.hasAttribute("data-saliendo")).toBe(false);
    // El respaldo ya no vuelve a avisar.
    act(() => vi.advanceTimersByTime(RESPALDO_DE_SALIDA_MS));
    expect(avisar).toHaveBeenCalledTimes(1);
  });

  test("si animationend no llega, avisa con el respaldo por tiempo", () => {
    const avisar = vi.fn();
    montar(avisar);
    act(() => iniciar());
    act(() => vi.advanceTimersByTime(RESPALDO_DE_SALIDA_MS));
    expect(avisar).toHaveBeenCalledTimes(1);
  });

  test("con movimiento reducido avisa de inmediato, sin gesto", () => {
    reducido = true;
    const avisar = vi.fn();
    const nodo = montar(avisar);
    act(() => iniciar());
    expect(avisar).toHaveBeenCalledTimes(1);
    expect(nodo.hasAttribute("data-saliendo")).toBe(false);
  });
});
