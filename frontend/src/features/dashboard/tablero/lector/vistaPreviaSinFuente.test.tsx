// @vitest-environment happy-dom
/** Mientras la fuente no llega, la barra de filtros del lector no muestra el nombre interno de cada filtro. */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";
import { tableroVacio } from "../modelo/normalizar";
import { VistaPrevia } from "./VistaPrevia";

describe("barra de filtros sin la fuente", () => {
  it("espera a la fuente en lugar de escribir p5 con solo Todos", () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const tablero = { ...tableroVacio(), cortes: { variables: ["p5", "p6"], cruzar_dos: false, formas: {} } };
    act(() => root.render(<VistaPrevia tablero={tablero} fuente={null} filtro={[]} onFiltro={() => undefined} />));
    expect(host.textContent).not.toContain("p5");
    expect(host.querySelector('[aria-busy="true"]')).not.toBeNull();
    act(() => root.unmount());
    host.remove();
  });
});
