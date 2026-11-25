// @vitest-environment happy-dom
/** El cambio de tipo con continuidad nunca deja de aplicar el cambio, y con movimiento reducido no mueve nada. */
import { afterEach, describe, expect, it, vi } from "vitest";

import { cambiarConContinuidad, conMovimiento } from "./continuidadDeTipo";

const conReducido = (si: boolean) => {
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: si && q.includes("reduce"), media: q, addEventListener: () => undefined, removeEventListener: () => undefined }));
  Object.defineProperty(window, "matchMedia", { configurable: true, value: globalThis.matchMedia });
};

function ponerCelda(id: string): HTMLElement {
  const celda = document.createElement("div");
  celda.className = "tablero-celda";
  celda.dataset.bloque = id;
  celda.innerHTML = '<div class="tablero-celda-contenido"><article class="tb-bloque" data-tipo="barras"></article></div>';
  document.body.appendChild(celda);
  return celda;
}

afterEach(() => {
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("cambio de tipo con continuidad", () => {
  it("aplica el cambio una sola vez aunque el bloque no esté en el lienzo", () => {
    conReducido(false);
    const cambiar = vi.fn();
    cambiarConContinuidad("no-esta", cambiar);
    expect(cambiar).toHaveBeenCalledTimes(1);
  });

  it("con movimiento reducido cambia sin capa, sin fundido y sin esperar ningún cuadro", () => {
    conReducido(true);
    expect(conMovimiento()).toBe(false);
    const celda = ponerCelda("b1");
    const animar = vi.fn();
    celda.querySelector<HTMLElement>(".tablero-celda-contenido")!.animate = animar as unknown as HTMLElement["animate"];
    const cuadros = vi.spyOn(globalThis, "requestAnimationFrame");
    const cambiar = vi.fn();
    cambiarConContinuidad("b1", cambiar);
    expect(cambiar).toHaveBeenCalledTimes(1);
    expect(cuadros).not.toHaveBeenCalled();
    expect(animar).not.toHaveBeenCalled();
    expect(document.querySelector(".tablero-gal-continuidad")).toBeNull();
  });

  it("con movimiento, el cambio ocurre de inmediato y lo demás se dibuja después", () => {
    conReducido(false);
    expect(conMovimiento()).toBe(true);
    ponerCelda("b1");
    const cuadros = vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation(() => 1);
    const cambiar = vi.fn();
    cambiarConContinuidad("b1", cambiar);
    expect(cambiar).toHaveBeenCalledTimes(1);
    expect(cuadros).toHaveBeenCalledTimes(1);
  });
});
