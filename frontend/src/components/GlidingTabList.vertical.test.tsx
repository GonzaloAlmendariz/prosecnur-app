// @vitest-environment happy-dom
// El seguro del rail vertical: el indicador sólo pinta el fondo de la pestaña activa cuando su última medición tiene
// tamaño real y cae sobre la pestaña. Sin eso la lista no lleva `data-indicador-listo` y la pestaña pinta su propio
// fondo, como antes del deslizado. Es el caso del sidebar de Codificación tras recarga limpia: indicador de 0×0 con la
// pestaña transparente y el ícono blanco sobre blanco.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { GlidingTabList, medirIndicadorVertical } from "./GlidingTabList";

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

describe("medirIndicadorVertical", () => {
  const caja = { offsetLeft: 4, offsetTop: 48, offsetWidth: 40, offsetHeight: 40, mismoContenedor: true };
  const rect = { x: 4, y: 48, width: 40, height: 40 };

  test("una pestaña con tamaño, en la lista y donde dice su caja, deja el indicador listo", () => {
    expect(medirIndicadorVertical(caja, rect)).toEqual({ geometry: { x: 4, y: 48, width: 40, height: 40 }, listo: true });
  });

  test("una medición de 0×0 no está lista", () => {
    const cero = { ...caja, offsetWidth: 0, offsetHeight: 0 };
    expect(medirIndicadorVertical(cero, { x: 0, y: 0, width: 0, height: 0 }).listo).toBe(false);
    expect(medirIndicadorVertical(caja, { ...rect, width: 0, height: 0 }).listo).toBe(false);
  });

  test("medida contra otro contenedor, o lejos de la pestaña, no está lista", () => {
    expect(medirIndicadorVertical({ ...caja, mismoContenedor: false }, rect).listo).toBe(false);
    expect(medirIndicadorVertical(caja, { ...rect, y: 50 }).listo).toBe(false);
  });

  test("la pestaña presionada (escalada desde su centro) sigue lista", () => {
    const k = 0.97;
    const presionada = { x: 4 + 20 * (1 - k), y: 48 + 20 * (1 - k), width: 40 * k, height: 40 * k };
    expect(medirIndicadorVertical(caja, presionada).listo).toBe(true);
  });
});

type Observado = { cb: ResizeObserverCallback; elementos: Element[] };
const observadores: Observado[] = [];
class ResizeObserverFalso {
  private registro: Observado;
  constructor(cb: ResizeObserverCallback) {
    this.registro = { cb, elementos: [] };
    observadores.push(this.registro);
  }
  observe(el: Element) { this.registro.elementos.push(el); }
  unobserve() {}
  disconnect() { this.registro.elementos = []; }
}

let host: HTMLDivElement;
let root: Root;
let original: typeof ResizeObserver | undefined;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  original = globalThis.ResizeObserver;
  (globalThis as { ResizeObserver: unknown }).ResizeObserver = ResizeObserverFalso;
  observadores.length = 0;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  (globalThis as { ResizeObserver: unknown }).ResizeObserver = original;
});

function rectDe(left: number, top: number, width: number, height: number): DOMRect {
  return { left, top, right: left + width, bottom: top + height, width, height, x: left, y: top, toJSON: () => ({}) } as DOMRect;
}

function fijarCaja(el: HTMLElement, caja: { left: number; top: number; width: number; height: number; padre: HTMLElement | null }) {
  Object.defineProperty(el, "offsetLeft", { configurable: true, get: () => caja.left });
  Object.defineProperty(el, "offsetTop", { configurable: true, get: () => caja.top });
  Object.defineProperty(el, "offsetWidth", { configurable: true, get: () => caja.width });
  Object.defineProperty(el, "offsetHeight", { configurable: true, get: () => caja.height });
  Object.defineProperty(el, "offsetParent", { configurable: true, get: () => caja.padre });
}

const avisarObservadores = () =>
  act(() => { for (const o of observadores) if (o.elementos.length) o.cb([], {} as ResizeObserver); });

describe("GlidingTabList vertical: data-indicador-listo", () => {
  function montar() {
    act(() =>
      root.render(
        <GlidingTabList activeKey="b" orientation="vertical" role="tablist" aria-label="Rail">
          <button type="button" role="tab" aria-selected={false} data-gliding-key="a">A</button>
          <button type="button" role="tab" aria-selected data-gliding-key="b">B</button>
        </GlidingTabList>,
      ),
    );
    const lista = host.querySelector<HTMLElement>(".pulso-gliding-tab-list")!;
    const activa = host.querySelector<HTMLElement>('[data-gliding-key="b"]')!;
    const indicador = host.querySelector<HTMLElement>(".pulso-gliding-tab-indicator")!;
    return { lista, activa, indicador };
  }

  test("con una medición de 0×0 el atributo no está y el indicador no se marca visible", () => {
    const { lista, indicador } = montar();
    // happy-dom no hace layout: todo mide 0, como un rail montado oculto.
    expect(lista.hasAttribute("data-indicador-listo")).toBe(false);
    expect(indicador.classList.contains("is-visible")).toBe(false);
  });

  test("con una medición válida el atributo está; si vuelve a medir cero, se retira", () => {
    const { lista, activa, indicador } = montar();
    lista.getBoundingClientRect = () => rectDe(10, 100, 48, 400);
    Object.defineProperty(lista, "offsetWidth", { configurable: true, get: () => 48 });
    Object.defineProperty(lista, "offsetHeight", { configurable: true, get: () => 400 });
    const caja = { left: 4, top: 48, width: 40, height: 40, padre: lista as HTMLElement | null };
    fijarCaja(activa, caja);
    activa.getBoundingClientRect = () => rectDe(14, 148, 40, 40);
    avisarObservadores();
    expect(lista.getAttribute("data-indicador-listo")).toBe("");
    expect(indicador.classList.contains("is-visible")).toBe(true);
    expect(indicador.style.getPropertyValue("--pulso-glide-y")).toBe("48px");
    expect(indicador.style.getPropertyValue("--pulso-glide-height")).toBe("40px");

    // El rail se oculta (o colapsa) y la medición vuelve a dar cero: el atributo se va en ese mismo ciclo.
    caja.width = 0;
    caja.height = 0;
    activa.getBoundingClientRect = () => rectDe(0, 0, 0, 0);
    avisarObservadores();
    expect(lista.hasAttribute("data-indicador-listo")).toBe(false);
  });

  test("el rail horizontal no expone el atributo", () => {
    act(() =>
      root.render(
        <GlidingTabList activeKey="a" role="tablist" aria-label="Barra">
          <button type="button" role="tab" aria-selected data-gliding-key="a">A</button>
        </GlidingTabList>,
      ),
    );
    expect(host.querySelector(".pulso-gliding-tab-list")!.hasAttribute("data-indicador-listo")).toBe(false);
  });
});

describe("CSS del rail: la pestaña activa sólo se vuelve transparente con el atributo", () => {
  const sinComentarios = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
  const reglas = (css: string) =>
    [...sinComentarios(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].trim(), cuerpo: m[2] }));

  test("toda regla del rail que vacía el fondo de la activa o muestra el indicador exige data-indicador-listo", () => {
    const css = readFileSync(path.join(SRC, "components", "ContextTabRail.css"), "utf8");
    const delSeguro = reglas(css).filter((r) =>
      /\.pulso-gliding-tab-indicator/.test(r.selector) && /display\s*:\s*block/.test(r.cuerpo)
      || /aria-selected="true"/.test(r.selector) && /background\s*:\s*transparent/.test(r.cuerpo),
    );
    expect(delSeguro.length, "el rail declara el relevo del fondo").toBeGreaterThanOrEqual(2);
    for (const r of delSeguro) {
      for (const s of r.selector.split(",")) expect(s, s).toContain("[data-indicador-listo]");
    }
  });

  test("sin el atributo rige el kit: la activa vertical pinta su fondo y el indicador vertical se oculta", () => {
    const theme = sinComentarios(readFileSync(path.join(SRC, "app", "theme.css"), "utf8"));
    expect(theme).toMatch(
      /\.pulso-gliding-tab-list\[data-gliding-orientation="vertical"\]\s*\[data-gliding-key\]\[aria-selected="true"\]\s*\{\s*background: var\(--pulso-gliding-indicator-bg\);/,
    );
    expect(theme).toMatch(
      /\.pulso-gliding-tab-list\[data-gliding-orientation="vertical"\] \.pulso-gliding-tab-indicator\s*\{\s*display: none;/,
    );
  });

  test("en vertical el indicador se desliza sólo por transform y sin transición con movimiento reducido", () => {
    const css = sinComentarios(readFileSync(path.join(SRC, "components", "ContextTabRail.css"), "utf8"));
    // La regla transiciona una sola propiedad, transform, con tokens de duración y de curva (hoy el resorte, con su
    // respaldo); lo que se fija es eso, no qué token en particular.
    const regla = css.match(/\[data-indicador-listo\][^{]*is-motion-ready[^{]*\{\s*transition:([^;]+);/)?.[1]?.trim() ?? "";
    expect(regla).toMatch(/^transform var\(--motion-dur-[a-z]+\) var\(--motion-ease-[a-z-]+(?:, var\(--motion-ease-[a-z-]+\))?\)$/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*?\[data-indicador-listo\][^{]*is-motion-ready[^{]*\{\s*transition: none;/);
  });
});
