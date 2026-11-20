// @vitest-environment happy-dom
// El reorden desliza las filas con la duración y la curva compartidas; no anima la fila que aterrizó con el fantasma, ni
// un cambio de filas (plegar, buscar) que no es un reorden.
import { act, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CURVA_ASENTAR, DURACION_ASENTAR_MS } from "../arrastre/movimientoArrastre";
import { useReordenAnimado } from "./useReordenAnimado";

let host: HTMLDivElement;
let root: Root;
let animar: ReturnType<typeof vi.fn>;
const omitir = { current: null as string | null };

function Lista({ orden }: { orden: string[] }) {
  const items = useRef(new Map<string, HTMLElement>());
  useReordenAnimado(items, orden, { omitir });
  return (
    <ul>
      {orden.map((id) => (
        <li key={id} data-id={id} ref={(el) => { if (el) items.current.set(id, el); else items.current.delete(id); }}>{id}</li>
      ))}
    </ul>
  );
}

/** Una lista con filas que siguen montadas mientras salen (`saliendo`) sin estar en el orden, como al plegar un nodo. */
function ListaConSalida({ orden, saliendo, version }: { orden: string[]; saliendo: string[]; version: number }) {
  const items = useRef(new Map<string, HTMLElement>());
  useReordenAnimado(items, orden, { version });
  const todas = [...orden.slice(0, 1), ...saliendo, ...orden.slice(1)];
  return (
    <ul>
      {todas.map((id) => (
        <li key={id} data-id={id} ref={(el) => { if (el) items.current.set(id, el); else items.current.delete(id); }}>{id}</li>
      ))}
    </ul>
  );
}

const originales: [string, PropertyDescriptor | undefined][] = [];
function definirLayout(top: (el: HTMLElement) => number) {
  for (const [nombre, leer] of [["offsetTop", function (this: HTMLElement) { return top(this); }], ["offsetParent", () => null]] as const) {
    originales.push([nombre, Object.getOwnPropertyDescriptor(HTMLElement.prototype, nombre)]);
    Object.defineProperty(HTMLElement.prototype, nombre, { configurable: true, get: leer });
  }
}
function restaurarLayout() {
  for (const [nombre, d] of originales.reverse()) {
    if (d) Object.defineProperty(HTMLElement.prototype, nombre, d);
    else delete (HTMLElement.prototype as unknown as Record<string, unknown>)[nombre];
  }
  originales.length = 0;
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  animar = vi.fn();
  // Cada fila mide 50 px por su lugar en el DOM (layout: offsetTop; happy-dom no calcula layout).
  definirLayout((el) => (el.parentElement ? [...el.parentElement.children].indexOf(el) : 0) * 50);
  HTMLElement.prototype.animate = animar as unknown as typeof HTMLElement.prototype.animate;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  omitir.current = null;
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.restoreAllMocks(); restaurarLayout(); });

const idsAnimados = () => animar.mock.contexts.map((el) => (el as HTMLElement).dataset.id);

describe("reorden animado", () => {
  // P18 del loop (19/11): la línea base se medía con getBoundingClientRect mientras un contenedor hacía su entrada de
  // -4 px; al primer reorden todas las filas se animaban 4 px sin haberse movido.
  it("una transform en curso al medir la línea base no anima filas que no se movieron", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const i = this.parentElement ? [...this.parentElement.children].indexOf(this) : 0;
      return { top: i * 50 - 4, left: 0, right: 0, bottom: 0, width: 0, height: 50, x: 0, y: i * 50 - 4, toJSON: () => ({}) };
    });
    act(() => root.render(<ListaConSalida orden={["a", "b", "c"]} saliendo={[]} version={1} />));
    vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockImplementation(function (this: HTMLElement) {
      const i = this.parentElement ? [...this.parentElement.children].indexOf(this) : 0;
      return { top: i * 50, left: 0, right: 0, bottom: 0, width: 0, height: 50, x: 0, y: i * 50, toJSON: () => ({}) };
    });
    act(() => root.render(<ListaConSalida orden={["a", "b", "c"]} saliendo={[]} version={2} />));
    expect(animar).not.toHaveBeenCalled();
  });

  it("intercambiar dos filas anima ambas, con la duración y la curva compartidas", () => {
    act(() => root.render(<Lista orden={["a", "b", "c"]} />));
    expect(animar).not.toHaveBeenCalled();
    act(() => root.render(<Lista orden={["b", "a", "c"]} />));
    expect(idsAnimados().sort()).toEqual(["a", "b"]);
    const [cuadros, opciones] = animar.mock.calls[0];
    expect(opciones).toEqual({ duration: DURACION_ASENTAR_MS, easing: CURVA_ASENTAR });
    expect(cuadros[1]).toEqual({ transform: "translateY(0)" });
  });

  it("la fila que aterrizó con el fantasma no se anima dos veces", () => {
    act(() => root.render(<Lista orden={["a", "b", "c"]} />));
    omitir.current = "a";
    act(() => root.render(<Lista orden={["b", "c", "a"]} />));
    expect(idsAnimados().sort()).toEqual(["b", "c"]);
    expect(omitir.current).toBeNull();
  });

  it("aparecer o desaparecer filas no es un reorden: no se anima nada", () => {
    act(() => root.render(<Lista orden={["a", "b", "c"]} />));
    act(() => root.render(<Lista orden={["a", "c"]} />));
    expect(animar).not.toHaveBeenCalled();
  });

  // G8 de la oleada de movimiento (2026-11-19). Mata: que las filas de debajo de un nodo plegado salten al hueco cuando
  // los hijos terminan de salir, o que las filas que salen cuenten como parte del orden.
  it("las filas que salen no cuentan; al subir la versión, las de debajo suben deslizándose al hueco", () => {
    act(() => root.render(<ListaConSalida orden={["a", "b", "c"]} saliendo={[]} version={0} />));
    act(() => root.render(<ListaConSalida orden={["a", "c"]} saliendo={["b"]} version={0} />));
    expect(animar).not.toHaveBeenCalled();
    act(() => root.render(<ListaConSalida orden={["a", "c"]} saliendo={[]} version={1} />));
    expect(idsAnimados()).toEqual(["c"]);
    expect(animar.mock.calls[0]![0][0]).toEqual({ transform: "translateY(50px)" });
  });

  it("con movimiento reducido salta sin animar", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    act(() => root.render(<Lista orden={["a", "b"]} />));
    act(() => root.render(<Lista orden={["b", "a"]} />));
    expect(animar).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
