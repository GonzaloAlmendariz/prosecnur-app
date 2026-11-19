// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { DURACION_DE_MARCA_MS, llevarALaVista, useRecienAgregados } from "./useRecienAgregados";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.useFakeTimers();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

function Sonda({ ids, clave, extra }: { ids: string[]; clave?: string; extra?: number }) {
  const nuevos = useRecienAgregados(ids, clave);
  return (
    <ul data-extra={extra}>
      {ids.map((id) => <li key={id} data-id={id} data-recien-agregado={nuevos.has(id) ? "" : undefined} />)}
    </ul>
  );
}

const pintar = (ids: string[], clave?: string, extra?: number) => act(() => root.render(<Sonda ids={ids} clave={clave} extra={extra} />));
const marcadas = () => [...host.querySelectorAll("[data-recien-agregado]")].map((n) => n.getAttribute("data-id"));

describe("useRecienAgregados", () => {
  test("el primer render no marca nada", () => {
    pintar(["a", "b", "c"]);
    expect(marcadas()).toEqual([]);
  });

  test("un id nuevo se marca y los demás no", () => {
    pintar(["a", "b"]);
    pintar(["a", "b", "c"]);
    expect(marcadas()).toEqual(["c"]);
  });

  test("hasta tres ids nuevos se marcan y cuatro o más no (carga, filtro o pegado masivo)", () => {
    pintar(["a"]);
    pintar(["a", "b", "c", "d"]);
    expect(marcadas()).toEqual(["b", "c", "d"]);
    pintar(["a", "b", "c", "d", "e", "f", "g", "h"]);
    expect(marcadas()).toEqual([]);
  });

  test("al cambiar la clave la lista se reinicia sin marcar nada", () => {
    pintar(["a"], "p1");
    pintar(["x", "y"], "p2");
    expect(marcadas()).toEqual([]);
    pintar(["x", "y", "z"], "p2");
    expect(marcadas()).toEqual(["z"]);
  });

  test("un renombre (sale un id y entra otro) no marca nada", () => {
    pintar(["a", "b", "c"]);
    pintar(["a", "b", "c2"]);
    expect(marcadas()).toEqual([]);
    pintar(["a", "b", "c2", "d"]);
    expect(marcadas()).toEqual(["d"]);
  });

  test("quitar un elemento no marca nada", () => {
    pintar(["a", "b", "c"]);
    pintar(["a", "c"]);
    expect(marcadas()).toEqual([]);
  });

  test("un re-render ajeno dentro de la ventana conserva la marca y no la repite después", () => {
    pintar(["a"]);
    pintar(["a", "b"]);
    pintar(["a", "b"], undefined, 1);
    expect(marcadas()).toEqual(["b"]);
    act(() => { vi.advanceTimersByTime(DURACION_DE_MARCA_MS + 1); });
    expect(marcadas()).toEqual([]);
    pintar(["a", "b"], undefined, 2);
    expect(marcadas()).toEqual([]);
  });

  test("la marca se apaga al siguiente cambio de la lista", () => {
    pintar(["a"]);
    pintar(["a", "b"]);
    expect(marcadas()).toEqual(["b"]);
    pintar(["a", "b", "c"]);
    expect(marcadas()).toEqual(["c"]);
    pintar(["a", "c"]);
    expect(marcadas()).toEqual([]);
  });

  test("a los 600 ms la marca se apaga sola", () => {
    pintar(["a"]);
    pintar(["a", "b"]);
    act(() => { vi.advanceTimersByTime(DURACION_DE_MARCA_MS - 10); });
    expect(marcadas()).toEqual(["b"]);
    act(() => { vi.advanceTimersByTime(20); });
    expect(marcadas()).toEqual([]);
  });
});

describe("llevarALaVista", () => {
  test("pide el desplazamiento mínimo y no falla donde scrollIntoView no existe", () => {
    const el = document.createElement("li");
    const llamada = vi.fn();
    el.scrollIntoView = llamada;
    llevarALaVista(el);
    expect(llamada).toHaveBeenCalledWith(expect.objectContaining({ block: "nearest" }));
    expect(() => llevarALaVista(null)).not.toThrow();
    const sin = document.createElement("li");
    Object.defineProperty(sin, "scrollIntoView", { value: undefined });
    expect(() => llevarALaVista(sin)).not.toThrow();
  });
});
