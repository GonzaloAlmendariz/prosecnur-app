// @vitest-environment happy-dom
/**
 * Al ordenar, dos filas que se cruzan montaban sus rótulos un instante (pendiente de los recorridos): la que baja se
 * atenúa a 0.35 durante el cruce y vuelve entera al llegar; la que sube se mueve sin atenuarse.
 */
import { act, useRef } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { useReordenFilas } from "./useReordenFilas";

function Lista({ orden }: { orden: string[] }) {
  const filas = useRef(new Map<string, HTMLElement>());
  useReordenFilas(filas, orden, false);
  return (
    <ol>
      {orden.map((k) => (
        <li key={k} data-k={k} ref={(el) => { if (el) filas.current.set(k, el); else filas.current.delete(k); }}>
          {k}
        </li>
      ))}
    </ol>
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  delete (HTMLElement.prototype as { animate?: unknown }).animate;
});

it("la fila que baja se atenúa a 0.35 en el cruce; la que sube, no", () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockImplementation(function (this: HTMLElement) {
    return this.parentElement ? [...this.parentElement.children].indexOf(this) * 30 : 0;
  });
  const llamadas: { k: string | undefined; cuadros: Keyframe[] }[] = [];
  (HTMLElement.prototype as { animate?: unknown }).animate = function (this: HTMLElement, cuadros: Keyframe[]) {
    llamadas.push({ k: this.dataset.k, cuadros });
    return {};
  };
  const host = document.createElement("div");
  document.body.append(host);
  const raiz = createRoot(host);
  act(() => raiz.render(<Lista orden={["a", "b", "c"]} />));
  act(() => raiz.render(<Lista orden={["c", "a", "b"]} />));
  const opacidad = (k: string) => llamadas.filter((l) => l.k === k).flatMap((l) => l.cuadros.map((c) => c.opacity)).filter((o) => o !== undefined);
  // "a" y "b" bajan un puesto; "c" sube dos.
  expect(opacidad("a")).toContain(0.35);
  expect(opacidad("b")).toContain(0.35);
  expect(opacidad("c")).toEqual([]);
  // Al llegar, enteras.
  for (const k of ["a", "b"]) expect(opacidad(k).at(-1)).toBe(1);
  act(() => raiz.unmount());
  host.remove();
});
