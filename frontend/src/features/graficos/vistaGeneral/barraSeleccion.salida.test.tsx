// @vitest-environment happy-dom
// G8 de la oleada de movimiento (2026-11-19). Mata: una barra de selección que desaparece de golpe al vaciar la
// selección, que espera un tiempo fijo en vez de su propia animación, que se retira con la animación de un hijo o que
// deja pulsar sus botones mientras sale.
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BarraSeleccion } from "./BarraSeleccion";
import type { FilaVistaGeneral } from "./modeloVistaGeneral";

const filas = [{ id: "ap", rotulo: "Apertura" }, { id: "c1", rotulo: "1. Satisfacción" }] as unknown as FilaVistaGeneral[];
const nada = () => undefined;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.restoreAllMocks(); });

const pintar = (seleccionadas: number) => act(() => root.render(createElement(BarraSeleccion, {
  filas, seleccionadas, destinosHabilitados: new Set(["c1"]), onMoverA: nada, onDuplicar: nada, onEliminar: nada, onVaciar: nada,
})));
const barra = () => host.querySelector<HTMLElement>(".pulso-f6-vg-selbar");
const fin = (el: Element) => act(() => { el.dispatchEvent(new Event("animationend", { bubbles: true })); });

describe("salida de la barra de selección", () => {
  it("al vaciar la selección se queda saliendo, con lo último que mostraba, hasta terminar su animación", () => {
    pintar(2);
    pintar(0);
    const b = barra();
    expect(b).not.toBeNull();
    expect(b!.hasAttribute("data-saliendo")).toBe(true);
    expect(b!.getAttribute("aria-hidden")).toBe("true");
    expect(b!.getAttribute("role")).toBeNull();
    expect(b!.textContent).toContain("2 láminas elegidas");
    // La animación de un hijo no la retira; la suya sí.
    fin(b!.querySelector("button")!);
    expect(barra()).not.toBeNull();
    fin(b!);
    expect(barra()).toBeNull();
  });

  it("mientras sale, sus controles son inertes: ni foco ni clic, la barra se queda con el puntero", () => {
    pintar(1);
    pintar(0);
    const hijos = [...barra()!.children];
    expect(hijos.length).toBeGreaterThan(0);
    for (const h of hijos) expect(h.hasAttribute("inert"), h.className).toBe(true);
  });

  it("si vuelve a haber selección mientras sale, se queda y recupera sus controles", () => {
    pintar(2);
    pintar(0);
    pintar(3);
    const b = barra()!;
    expect(b.hasAttribute("data-saliendo")).toBe(false);
    expect(b.getAttribute("role")).toBe("toolbar");
    expect([...b.children].some((h) => h.hasAttribute("inert"))).toBe(false);
    expect(b.textContent).toContain("3 láminas elegidas");
  });

  it("con movimiento reducido se retira de golpe", () => {
    vi.spyOn(window, "matchMedia").mockImplementation((q: string) => ({
      matches: q.includes("reduce"), media: q, onchange: null,
      addEventListener: nada, removeEventListener: nada, addListener: nada, removeListener: nada, dispatchEvent: () => false,
    }) as MediaQueryList);
    pintar(2);
    pintar(0);
    expect(barra()).toBeNull();
  });
});
