// @vitest-environment happy-dom
/**
 * El medidor de textos del reparto (`medida.ts`) guarda sus medidas. Una tomada antes de que cargue la letra del tablero
 * mide con la de respaldo, más angosta: la columna de los rótulos quedaba corta y una palabra se partía por dentro
 * ("Bastant" y "e"). Al terminar de cargar una letra, el medidor se rehace y mide de nuevo.
 */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useMedidor } from "./medida";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Ancho por letra que da el lienzo: 5 px con la letra de respaldo y 8 px con la del tablero. */
let anchoPorLetra = 5;
let alCargar: (() => void) | null = null;
let oyentes: (() => void)[] = [];
const original = Object.getOwnPropertyDescriptor(document, "fonts");

beforeEach(() => {
  anchoPorLetra = 5;
  oyentes = [];
  const lista = new Promise<void>((resolver) => {
    alCargar = resolver;
  });
  Object.defineProperty(document, "fonts", {
    configurable: true,
    value: { status: "loading", ready: lista, addEventListener: (_: string, f: () => void) => oyentes.push(f), removeEventListener: (_: string, f: () => void) => (oyentes = oyentes.filter((x) => x !== f)) },
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation((() => ({ font: "", measureText: (t: string) => ({ width: t.length * anchoPorLetra }) })) as unknown as HTMLCanvasElement["getContext"]);
});
afterEach(() => {
  vi.restoreAllMocks();
  if (original) Object.defineProperty(document, "fonts", original);
  document.body.innerHTML = "";
});

function Rotulo() {
  const medir = useMedidor("Inter, sans-serif");
  return <span data-ancho={medir("Bastante", 400, 15)} />;
}
const ancho = () => Number(document.querySelector("span")?.getAttribute("data-ancho"));

describe("el medidor vuelve a medir cuando termina de cargar la letra", () => {
  it("la medida tomada con la letra de respaldo no se queda: al cargar la del tablero mide de nuevo", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const raiz = createRoot(host);
    act(() => raiz.render(<Rotulo />));
    expect(ancho()).toBe(40);
    // Llega la letra del tablero.
    anchoPorLetra = 8;
    await act(async () => {
      alCargar?.();
      await Promise.resolve();
    });
    expect(ancho()).toBe(64);
    // Y cada vez que cargue otra (un peso que faltaba).
    anchoPorLetra = 9;
    act(() => oyentes.forEach((f) => f()));
    expect(ancho()).toBe(72);
    act(() => raiz.unmount());
    expect(oyentes).toHaveLength(0);
  });
  it("con las letras ya cargadas no espera nada y mide una sola vez", () => {
    Object.defineProperty(document, "fonts", { configurable: true, value: { status: "loaded", ready: new Promise<void>(() => undefined), addEventListener: () => undefined, removeEventListener: () => undefined } });
    anchoPorLetra = 8;
    const host = document.createElement("div");
    document.body.append(host);
    act(() => createRoot(host).render(<Rotulo />));
    expect(ancho()).toBe(64);
  });
});
