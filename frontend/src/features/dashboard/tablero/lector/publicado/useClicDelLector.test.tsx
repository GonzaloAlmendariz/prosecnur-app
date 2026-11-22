// @vitest-environment happy-dom
import { act, useRef } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import type { Resaltado } from "../../modelo/contratoVista";
import { origenDelClic, useClicDelLector, type ClicEnCategoria } from "./useClicDelLector";

function Pagina({ activo, puntero, alClic }: { activo: boolean; puntero: Resaltado; alClic: ClicEnCategoria }) {
  const ref = useRef<HTMLDivElement>(null);
  useClicDelLector(ref, puntero, activo ? alClic : null);
  // Como en la app: la página del lector solo existe en la Vista previa.
  return activo ? (
    <div ref={ref}>
      <div className="tb-celda" data-bloque="b1">
        <span className="tb-barra">Mujer</span>
        <button type="button">Ordenar</button>
      </div>
    </div>
  ) : null;
}

describe("clic del lector", () => {
  it("fija la categoría del puntero aunque la página aparezca después; ignora los controles", () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const alClic = vi.fn();
    const puntero = { variable: "sexo", codigo: "2" };
    act(() => root.render(<Pagina activo={false} puntero={puntero} alClic={alClic} />));
    act(() => root.render(<Pagina activo puntero={puntero} alClic={alClic} />));
    act(() => host.querySelector<HTMLElement>(".tb-barra")?.click());
    expect(alClic).toHaveBeenCalledWith("b1", puntero, false);
    act(() => host.querySelector<HTMLElement>("button")?.click());
    expect(alClic).toHaveBeenCalledTimes(1);
    act(() => root.unmount());
    host.remove();
  });

  it("el origen es el bloque de la celda", () => {
    const celda = document.createElement("div");
    celda.className = "tb-celda";
    celda.setAttribute("data-bloque", "b9");
    const barra = document.createElement("span");
    celda.appendChild(barra);
    expect(origenDelClic(barra)).toBe("b9");
    expect(origenDelClic(document.createElement("span"))).toBeNull();
  });
});
