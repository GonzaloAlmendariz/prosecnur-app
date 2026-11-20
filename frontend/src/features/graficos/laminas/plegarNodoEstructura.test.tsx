// @vitest-environment happy-dom
// G8 de la oleada de movimiento (2026-11-19). Mata: los hijos de un nodo de la Estructura que se cortan de golpe al
// plegarlo, que se retiran con la animación de un hijo o que se pueden pulsar mientras salen.
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Slide, SlideType } from "../../../api/graficos";
import { EstructuraInforme } from "./EstructuraInforme";
import { useLaminasUi } from "./laminasStore";
import { construirEstructura } from "./modeloEstructura";

const s = (id: string, tipo: SlideType, titulo: string): Slide => ({ id, tipo, payload: { titulo } });
const estructura = construirEstructura([
  s("d", "p_slide_seccion", "Perfil"),
  s("e", "p_slide_1_grafico", "Edad"),
  s("f", "p_slide_1_grafico", "Sexo"),
]);

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  useLaminasUi.setState({ cerrados: {}, consulta: "" });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root.render(createElement(EstructuraInforme, {
    onCerrar: () => undefined, estructura, posicionActiva: 1, onSeleccionar: () => undefined, validacion: {},
  })));
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.restoreAllMocks(); });

const hijos = () => host.querySelector<HTMLElement>(".pulso-f6-nodo-hijos");
const cabeza = () => host.querySelector<HTMLButtonElement>(".pulso-f6-nodo-cabeza")!;
const fin = (el: Element) => act(() => { el.dispatchEvent(new Event("animationend", { bubbles: true })); });

describe("plegar un nodo de la Estructura", () => {
  it("los hijos salen como un bloque inerte y se desmontan al terminar su propia animación", () => {
    expect(hijos()).not.toBeNull();
    act(() => cabeza().click());
    expect(cabeza().getAttribute("aria-expanded")).toBe("false");
    const h = hijos();
    expect(h).not.toBeNull();
    expect(h!.hasAttribute("data-saliendo")).toBe(true);
    expect(h!.hasAttribute("inert")).toBe(true);
    expect(h!.getAttribute("aria-hidden")).toBe("true");
    expect(h!.querySelectorAll(".pulso-f6-lamina")).toHaveLength(3);
    fin(h!.querySelector(".pulso-f6-lamina")!);
    expect(hijos()).not.toBeNull();
    fin(h!);
    expect(hijos()).toBeNull();
  });

  it("volver a abrir mientras sale lo deja abierto y operable", () => {
    act(() => cabeza().click());
    act(() => cabeza().click());
    const h = hijos()!;
    expect(h.hasAttribute("data-saliendo")).toBe(false);
    expect(h.hasAttribute("inert")).toBe(false);
  });

  it("con movimiento reducido se desmontan de golpe", () => {
    vi.spyOn(window, "matchMedia").mockImplementation((q: string) => ({
      matches: q.includes("reduce"), media: q, onchange: null, addEventListener: () => undefined, removeEventListener: () => undefined,
      addListener: () => undefined, removeListener: () => undefined, dispatchEvent: () => false,
    }) as MediaQueryList);
    act(() => cabeza().click());
    expect(hijos()).toBeNull();
  });
});

// Mata (QA del 19/11): al plegar un capítulo, las cabeceras de los nodos de debajo saltaban en un cuadro mientras sus
// filas se deslizaban, y quedaban un instante encima de ellas. Al desplegar, lo mismo al revés.
describe("plegar un capítulo con otro debajo", () => {
  const dos = construirEstructura([
    s("d", "p_slide_seccion", "Perfil"),
    s("e", "p_slide_1_grafico", "Edad"),
    s("f", "p_slide_1_grafico", "Sexo"),
    s("g", "p_slide_seccion", "Opinión"),
    s("h", "p_slide_1_grafico", "Confianza"),
  ]);
  const animadas: Element[] = [];
  const originales: [string, PropertyDescriptor | undefined][] = [];

  beforeEach(() => {
    animadas.length = 0;
    // Cada elemento mide según su lugar en el documento: si los hijos del primer capítulo se desmontan, lo de debajo sube.
    // Layout por offsetTop (lo que mide useReordenAnimado); happy-dom no calcula layout.
    for (const [nombre, leer] of [
      ["offsetTop", function (this: HTMLElement) { return Array.from(document.body.querySelectorAll("*")).indexOf(this) * 10; }],
      ["offsetParent", () => null],
    ] as const) {
      originales.push([nombre, Object.getOwnPropertyDescriptor(HTMLElement.prototype, nombre)]);
      Object.defineProperty(HTMLElement.prototype, nombre, { configurable: true, get: leer });
    }
    (HTMLElement.prototype as unknown as { animate: unknown }).animate = function (this: Element) {
      animadas.push(this);
      return { onfinish: null, oncancel: null };
    };
    act(() => root.render(createElement(EstructuraInforme, {
      onCerrar: () => undefined, estructura: dos, posicionActiva: 1, onSeleccionar: () => undefined, validacion: {},
    })));
  });
  afterEach(() => {
    delete (HTMLElement.prototype as unknown as { animate?: unknown }).animate;
    for (const [nombre, d] of originales.reverse()) {
      if (d) Object.defineProperty(HTMLElement.prototype, nombre, d);
      else delete (HTMLElement.prototype as unknown as Record<string, unknown>)[nombre];
    }
    originales.length = 0;
  });

  const cabezas = () => Array.from(host.querySelectorAll<HTMLButtonElement>(".pulso-f6-nodo-cabeza"));

  it("al terminar de plegar el primero, la cabecera del segundo sube deslizándose con sus filas", () => {
    const [primera, segunda] = cabezas();
    act(() => primera!.click());
    const salen = host.querySelector<HTMLElement>(".pulso-f6-nodo-hijos[data-saliendo]")!;
    animadas.length = 0;
    fin(salen);
    expect(animadas).toContain(segunda);
  });

  it("al desplegarlo, la cabecera del segundo baja deslizándose mientras entran los hijos", () => {
    const [primera, segunda] = cabezas();
    act(() => primera!.click());
    fin(host.querySelector<HTMLElement>(".pulso-f6-nodo-hijos[data-saliendo]")!);
    animadas.length = 0;
    act(() => primera!.click());
    expect(animadas).toContain(segunda);
  });
});
