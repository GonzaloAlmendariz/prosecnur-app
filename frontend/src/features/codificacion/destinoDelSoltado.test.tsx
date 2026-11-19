// @vitest-environment happy-dom
// La acción de un soltado sobre un destino (asignar, el pulso) espera a que el fantasma llegue: si corriera al
// soltar, con el filtro "Por codificar" la fila saldría de la lista y dnd-kit no animaría el soltado.
import type { DropAnimationFunction } from "@dnd-kit/core";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MARGEN_DE_LA_ACCION_MS, useDestinoDelSoltado, type DestinoDelSoltado } from "./destinoDelSoltado";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
let hook: DestinoDelSoltado;

function Sonda() {
  hook = useDestinoDelSoltado();
  return null;
}

beforeEach(() => {
  vi.useFakeTimers();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root.render(<Sonda />));
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

type Argumentos = Parameters<DropAnimationFunction>[0];

/** Un soltado de mentira cuyo viaje termina cuando el test llama a `terminar`. */
function soltado() {
  let terminar = () => undefined as void;
  const animate = vi.fn(() => {
    const animacion = { onfinish: null as null | (() => void) };
    terminar = () => animacion.onfinish?.();
    return animacion;
  });
  const argumentos = {
    active: { id: "r1", data: { current: undefined }, node: document.createElement("li"), rect: { left: 10, top: 20, width: 300, height: 30, right: 310, bottom: 50 } },
    dragOverlay: { node: { animate } as unknown as HTMLElement, rect: { left: 100, top: 200, width: 40, height: 20, right: 140, bottom: 220 } },
    draggableNodes: new Map(),
    droppableContainers: {},
    measuringConfiguration: {},
    transform: { x: 90, y: 180, scaleX: 1, scaleY: 1 },
  } as unknown as Argumentos;
  return { argumentos, terminar: () => terminar() };
}

const RECT = { left: 400, top: 500, width: 200, height: 100 };

describe("useDestinoDelSoltado: la acción del soltado", () => {
  it("sobre un destino no corre al soltar sino cuando el fantasma llega", async () => {
    const accion = vi.fn();
    const { argumentos, terminar } = soltado();
    hook.recordar(RECT, accion);
    const viaje = hook.animacion(argumentos);
    expect(accion).not.toHaveBeenCalled();
    terminar();
    await viaje;
    expect(accion).toHaveBeenCalledTimes(1);
  });

  it("si la librería no anima el soltado, la acción corre igual pasado el margen", () => {
    const accion = vi.fn();
    hook.recordar(RECT, accion);
    vi.advanceTimersByTime(MARGEN_DE_LA_ACCION_MS - 1);
    expect(accion).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(accion).toHaveBeenCalledTimes(1);
  });

  it("corre una sola vez aunque el viaje termine después del margen", async () => {
    const accion = vi.fn();
    const { argumentos, terminar } = soltado();
    hook.recordar(RECT, accion);
    const viaje = hook.animacion(argumentos);
    vi.advanceTimersByTime(MARGEN_DE_LA_ACCION_MS);
    terminar();
    await viaje;
    expect(accion).toHaveBeenCalledTimes(1);
  });

  it("sin destino corre en el acto", () => {
    const accion = vi.fn();
    hook.recordar(null, accion);
    expect(accion).toHaveBeenCalledTimes(1);
  });

  it("al desmontar, la acción pendiente se hace: el soltado no se pierde", () => {
    const accion = vi.fn();
    hook.recordar(RECT, accion);
    act(() => root.unmount());
    expect(accion).toHaveBeenCalledTimes(1);
    root = createRoot(host);
  });
});
