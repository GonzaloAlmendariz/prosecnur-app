// @vitest-environment happy-dom
// La lámina de varios gráficos que no cabe sale partida; el interruptor la deja en una sola (meta.una_lamina, 2026-12-20).
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Slide } from "../../../api/graficos";
import { usePlanStore } from "../store";
import { UnaLaminaSalida } from "./UnaLaminaSalida";

let host: HTMLDivElement;
let root: Root;
const original = usePlanStore.getState().updateSlidePayload;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  usePlanStore.setState({ updateSlidePayload: original });
});

const lamina = (meta?: Record<string, unknown>) =>
  ({ id: "s1", tipo: "p_slide_4_graficos", payload: meta ? { meta } : {} }) as unknown as Slide;

describe("una sola lámina", () => {
  it("apagado por defecto; encenderlo guarda una_lamina = true", () => {
    const espia = vi.fn();
    usePlanStore.setState({ updateSlidePayload: espia } as never);
    act(() => root.render(createElement(UnaLaminaSalida, { slide: lamina() })));
    const sw = host.querySelector('[role="switch"]');
    expect(sw?.getAttribute("aria-checked")).toBe("false");
    act(() => (sw as HTMLElement).click());
    expect(espia).toHaveBeenCalledWith("s1", { meta: { una_lamina: true } });
  });

  it("encendido; apagarlo borra la clave", () => {
    const espia = vi.fn();
    usePlanStore.setState({ updateSlidePayload: espia } as never);
    act(() => root.render(createElement(UnaLaminaSalida, { slide: lamina({ una_lamina: true, antetitulo: "Perfil" }) })));
    const sw = host.querySelector('[role="switch"]');
    expect(sw?.getAttribute("aria-checked")).toBe("true");
    act(() => (sw as HTMLElement).click());
    expect(espia).toHaveBeenCalledWith("s1", { meta: { antetitulo: "Perfil" } });
  });

  it("el resumen de un público nace en una sola; apagarlo guarda una_lamina = false", () => {
    const espia = vi.fn();
    usePlanStore.setState({ updateSlidePayload: espia } as never);
    const resumen = { ...lamina(), tipo: "p_slide_resumen_publico" } as Slide;
    act(() => root.render(createElement(UnaLaminaSalida, { slide: resumen })));
    const sw = host.querySelector('[role="switch"]');
    expect(sw?.getAttribute("aria-checked")).toBe("true");
    act(() => (sw as HTMLElement).click());
    expect(espia).toHaveBeenCalledWith("s1", { meta: { una_lamina: false } });
  });

  it("el resumen que salió dividido lo muestra apagado; encenderlo guarda una_lamina = true", () => {
    const espia = vi.fn();
    usePlanStore.setState({ updateSlidePayload: espia } as never);
    const resumen = { ...lamina(), tipo: "p_slide_resumen_publico" } as Slide;
    act(() => root.render(createElement(UnaLaminaSalida, { slide: resumen, partida: true })));
    const sw = host.querySelector('[role="switch"]');
    expect(sw?.getAttribute("aria-checked")).toBe("false");
    act(() => (sw as HTMLElement).click());
    expect(espia).toHaveBeenCalledWith("s1", { meta: { una_lamina: true } });
  });
});
