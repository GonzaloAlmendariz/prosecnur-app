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

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  animar = vi.fn();
  // Cada fila mide 50 px por su lugar en el DOM.
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const i = this.parentElement ? [...this.parentElement.children].indexOf(this) : 0;
    return { top: i * 50, left: 0, right: 0, bottom: 0, width: 0, height: 50, x: 0, y: i * 50, toJSON: () => ({}) };
  });
  HTMLElement.prototype.animate = animar as unknown as typeof HTMLElement.prototype.animate;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  omitir.current = null;
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.restoreAllMocks(); });

const idsAnimados = () => animar.mock.contexts.map((el) => (el as HTMLElement).dataset.id);

describe("reorden animado", () => {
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

  it("con movimiento reducido salta sin animar", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    act(() => root.render(<Lista orden={["a", "b"]} />));
    act(() => root.render(<Lista orden={["b", "a"]} />));
    expect(animar).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
