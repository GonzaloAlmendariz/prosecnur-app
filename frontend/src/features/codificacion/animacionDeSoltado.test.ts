// @vitest-environment happy-dom
import type { DropAnimationFunction } from "@dnd-kit/core";
import { describe, expect, it, vi } from "vitest";
import { animacionDeSoltado, animacionDeSoltadoHaciaElDestino } from "./animacionDeSoltado";

describe("animacionDeSoltado", () => {
  it("con movimiento reducido no anima", () => {
    expect(animacionDeSoltado(true)).toBeNull();
  });
  it("sin movimiento reducido dura 160 ms con la curva de salida del kit", () => {
    const a = animacionDeSoltado(false);
    if (a === null || typeof a === "function") throw new Error("se esperaba una animación con opciones");
    expect(a.duration).toBe(160);
    expect(a.easing).toBe("cubic-bezier(0.23, 1, 0.32, 1)");
  });
});

type Argumentos = Parameters<DropAnimationFunction>[0];

/** Un soltado de mentira: el fantasma está en (100, 200) con 40x20 y la fila de origen en (10, 20). */
function soltado() {
  const animate = vi.fn((_cuadros: Keyframe[], _opciones: KeyframeAnimationOptions) => {
    const animacion = { onfinish: null as null | (() => void) };
    queueMicrotask(() => animacion.onfinish?.());
    return animacion;
  });
  const nodoDeLaFila = document.createElement("li");
  const fantasma = { animate } as unknown as HTMLElement;
  const argumentos = {
    active: { id: "p1", data: { current: undefined }, node: nodoDeLaFila, rect: { left: 10, top: 20, width: 300, height: 30, right: 310, bottom: 50 } },
    dragOverlay: { node: fantasma, rect: { left: 100, top: 200, width: 40, height: 20, right: 140, bottom: 220 } },
    draggableNodes: new Map(),
    droppableContainers: {},
    measuringConfiguration: {},
    transform: { x: 90, y: 180, scaleX: 1, scaleY: 1 },
  } as unknown as Argumentos;
  return { animate, argumentos, nodoDeLaFila };
}

describe("animacionDeSoltadoHaciaElDestino", () => {
  it("con un destino viaja a su centro, se encoge a 0.6 y se funde en 220 ms", async () => {
    const { animate, argumentos } = soltado();
    const anima = animacionDeSoltadoHaciaElDestino(() => ({ left: 400, top: 500, width: 200, height: 100 }), () => false);
    await anima(argumentos);
    expect(animate).toHaveBeenCalledTimes(1);
    const [cuadros, opciones] = animate.mock.calls[0]!;
    // El centro del fantasma es (120, 210); el del destino, (500, 550): faltan (380, 340) sobre el transform actual.
    expect(cuadros[0]).toMatchObject({ transform: "translate3d(90px, 180px, 0) scale(1)", opacity: 1 });
    expect(cuadros[1]!.opacity).toBe(0);
    expect(cuadros[1]!.transform).toMatch(/^translate3d\(470px, 520px, 0\) scale\(0\.58/);
    expect(opciones).toMatchObject({ duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)", fill: "forwards" });
  });

  it("sin destino vuelve a la fila de origen en 160 ms y deja oculta la fila hasta terminar", async () => {
    const { animate, argumentos, nodoDeLaFila } = soltado();
    const anima = animacionDeSoltadoHaciaElDestino(() => null, () => false);
    const fin = anima(argumentos);
    expect(nodoDeLaFila.style.opacity).toBe("0");
    await fin;
    const [cuadros, opciones] = animate.mock.calls[0]!;
    // La fila está 90 px a la izquierda y 180 arriba del fantasma: el transform final es el actual menos eso.
    expect(cuadros[1]).toMatchObject({ transform: "translate3d(0px, 0px, 0) scale(1)" });
    expect(cuadros[1]!.opacity).toBeUndefined();
    expect(opciones).toMatchObject({ duration: 160 });
    expect(nodoDeLaFila.style.opacity).toBe("");
  });

  it("con movimiento reducido no anima, haya o no destino", () => {
    const { animate, argumentos } = soltado();
    const anima = animacionDeSoltadoHaciaElDestino(() => ({ left: 0, top: 0, width: 10, height: 10 }), () => true);
    expect(anima(argumentos)).toBeUndefined();
    expect(animate).not.toHaveBeenCalled();
  });

  it("lee el destino en cada soltado, no al crearse", async () => {
    const { animate, argumentos } = soltado();
    let destino: { left: number; top: number; width: number; height: number } | null = null;
    const anima = animacionDeSoltadoHaciaElDestino(() => destino, () => false);
    await anima(argumentos);
    destino = { left: 0, top: 0, width: 10, height: 10 };
    await anima(argumentos);
    expect(animate.mock.calls[0]![1]).toMatchObject({ duration: 160 });
    expect(animate.mock.calls[1]![1]).toMatchObject({ duration: 220 });
  });
});
