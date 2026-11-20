// @vitest-environment happy-dom
// C10: el código quitado de una respuesta sale en una copia inerte y los que quedan cierran el hueco. Mata (QA del
// 19/11): la insignia recién agregada se medía a mitad de su gesto de entrada, corrida unos píxeles, y esa caja era el
// punto de partida de su deslizamiento cuando después se quitaba otra.
import { act, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CURVA_CERRAR } from "./useDeslizarTarjetas";
import { useSalidaDeInsignias } from "./useSalidaDeInsignias";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
const animaciones: { nodo: Element; cuadros: Keyframe[]; opciones: KeyframeAnimationOptions }[] = [];

function Fila({ ids, recientes = [] }: { ids: string[]; recientes?: string[] }) {
  const ref = useRef<HTMLLIElement>(null);
  useSalidaDeInsignias(ref, ids);
  return (
    <li ref={ref}>
      <span>texto</span>
      {ids.map((id) => (
        <span key={id} data-insignia-id={id} data-recien-agregado={recientes.includes(id) ? "" : undefined}>
          {id}
        </span>
      ))}
    </li>
  );
}

// happy-dom no calcula layout: las medidas de layout se definen a mano sobre el prototipo y se restauran al terminar.
const originales: [string, PropertyDescriptor | undefined][] = [];
function definir(nombre: string, leer: (this: HTMLElement) => unknown) {
  originales.push([nombre, Object.getOwnPropertyDescriptor(HTMLElement.prototype, nombre)]);
  Object.defineProperty(HTMLElement.prototype, nombre, { configurable: true, get: leer });
}
function restaurar() {
  for (const [nombre, descriptor] of originales.reverse()) {
    if (descriptor) Object.defineProperty(HTMLElement.prototype, nombre, descriptor);
    else delete (HTMLElement.prototype as unknown as Record<string, unknown>)[nombre];
  }
  originales.length = 0;
}

const posicion = (el: HTMLElement) => (el.parentElement ? Array.from(el.parentElement.querySelectorAll("[data-insignia-id]")).indexOf(el) : -1);

beforeEach(() => {
  animaciones.length = 0;
  // Layout: cada insignia a 100 px de la anterior, con la fila como padre posicionado.
  definir("offsetParent", function () {
    return this.hasAttribute("data-insignia-id") ? this.closest("li") : null;
  });
  definir("offsetLeft", function () {
    return this.hasAttribute("data-insignia-id") ? 200 + posicion(this) * 100 : 0;
  });
  definir("offsetTop", () => 8);
  definir("offsetWidth", function () {
    return this.tagName === "LI" ? 800 : 90;
  });
  definir("offsetHeight", () => 24);
  // La caja visual de una recién agregada está corrida por su gesto de entrada (translateY).
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const x = this.hasAttribute("data-insignia-id") ? 200 + posicion(this) * 100 : 0;
    const y = this.hasAttribute("data-recien-agregado") ? 12 : 8;
    return { left: x, top: y, width: 90, height: 24, right: x + 90, bottom: y + 24, x, y, toJSON: () => ({}) } as DOMRect;
  });
  (HTMLElement.prototype as unknown as { animate: unknown }).animate = function (this: Element, cuadros: Keyframe[], opciones: KeyframeAnimationOptions) {
    animaciones.push({ nodo: this, cuadros, opciones });
    return { onfinish: null, oncancel: null };
  };
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  restaurar();
  delete (HTMLElement.prototype as unknown as { animate?: unknown }).animate;
});

describe("useSalidaDeInsignias", () => {
  it("la quitada se funde en una copia inerte en su sitio y la de después cierra el hueco", () => {
    act(() => root.render(<Fila ids={["a", "b"]} />));
    act(() => root.render(<Fila ids={["b"]} />));
    const copia = host.querySelector<HTMLElement>("[data-codigo-saliendo]");
    expect(copia?.textContent).toBe("a");
    expect(copia?.style.left).toBe("200px");
    expect(copia?.hasAttribute("inert")).toBe(true);
    const deslizada = animaciones.find((a) => a.nodo.getAttribute("data-insignia-id") === "b");
    expect(deslizada?.cuadros[0]!.transform).toBe("translate(100px, 0px)");
    expect(deslizada?.opciones.easing).toBe(CURVA_CERRAR);
  });

  it("la caja de antes es la de layout aunque la insignia estuviera entrando con su gesto", () => {
    act(() => root.render(<Fila ids={["a", "b"]} recientes={["b"]} />));
    act(() => root.render(<Fila ids={["b"]} />));
    const deslizada = animaciones.find((a) => a.nodo.getAttribute("data-insignia-id") === "b");
    expect(deslizada?.cuadros[0]!.transform).toBe("translate(100px, 0px)");
  });

  it("si la fila cambió de ancho, se va en seco", () => {
    act(() => root.render(<Fila ids={["a", "b"]} />));
    definir("offsetWidth", function () {
      return this.tagName === "LI" ? 640 : 90;
    });
    act(() => root.render(<Fila ids={["b"]} />));
    expect(host.querySelector("[data-codigo-saliendo]")).toBeNull();
    expect(animaciones).toHaveLength(0);
  });
});
