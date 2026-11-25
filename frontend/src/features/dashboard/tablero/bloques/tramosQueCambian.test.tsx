// @vitest-environment happy-dom
/**
 * Cifra de tramo que desaparece (pendiente de los recorridos): al cambiar los grupos visibles de unas apiladas sin
 * volver a montarlas, el alto de cada fila cambia y con él la letra de las cifras, mientras la pista conserva su ancho.
 * La medida se quedaba con la letra anterior: "11.8 %" seguía oculta aunque ya cabía. La pista se vuelve a medir
 * cuando cambia el tamaño de una cifra, no solo el de la pista.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";
import { TramosApilados, type Tramo } from "./TramosApilados";

let host: HTMLDivElement;
let root: Root;
let letra = 9;
const ancho = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth");
const RO = globalThis.ResizeObserver;
/** Observadores falsos: cada uno recuerda qué observa; `avisar(el)` llama solo a los que observan `el`. */
const observadores: { cb: ResizeObserverCallback; els: Set<Element> }[] = [];
function avisar(el: Element) {
  for (const o of observadores) if (o.els.has(el)) o.cb([], {} as ResizeObserver);
}
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  letra = 9;
  observadores.length = 0;
  globalThis.ResizeObserver = class {
    private o: { cb: ResizeObserverCallback; els: Set<Element> };
    constructor(cb: ResizeObserverCallback) {
      this.o = { cb, els: new Set() };
      observadores.push(this.o);
    }
    observe(el: Element) {
      this.o.els.add(el);
    }
    unobserve(el: Element) {
      this.o.els.delete(el);
    }
    disconnect() {
      this.o.els.clear();
    }
  } as unknown as typeof ResizeObserver;
  // Pista de 477 px; cada carácter mide `letra` px ("11.8 %" mide 54 px con letra 9 y 42 con letra 7).
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    get(this: HTMLElement) {
      if (this.classList.contains("tb-tramos")) return 477;
      if (this.classList.contains("tb-tramo-cifra-txt")) return (this.textContent ?? "").length * letra;
      return 0;
    },
  });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  if (ancho) Object.defineProperty(HTMLElement.prototype, "offsetWidth", ancho);
  globalThis.ResizeObserver = RO;
});

const tramo = (clave: string, proporcion: number): Tramo => ({ clave, proporcion, cifra: `${(proporcion * 100).toFixed(1)} %`, claro: false, estilo: {}, titulo: null });

it("con la letra más chica, la cifra que ya cabe vuelve a verse sin volver a montar", () => {
  const tramos = [tramo("a", 0.27), tramo("b", 0.44), tramo("c", 0.172), tramo("d", 0.118)];
  act(() => root.render(<TramosApilados grupoQa="t" tramos={tramos} />));
  const ultima = () => host.querySelectorAll<HTMLElement>(".tb-tramo-cifra")[3].dataset.visible;
  // 0.118 de 477 son 56 px: con letra 9 (54 px más 12 de margen) no cabe.
  expect(ultima()).toBe("no");
  letra = 7;
  const texto = host.querySelectorAll<HTMLElement>(".tb-tramo-cifra-txt")[3];
  act(() => avisar(texto));
  expect(ultima()).toBe("si");
});
