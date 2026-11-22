// @vitest-environment happy-dom
/** Movimiento de la página (etapa E4): entrada escalonada y cambio de página en el sentido de la navegación. */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { bloqueDePrueba } from "../bloques/pruebaDeBloques";
import { tableroVacio } from "../modelo/normalizar";
import type { Pagina, Tablero } from "../modelo/tipos";
import { PaginaRender } from "./PaginaRender";

const bloques = (pre: string) => Array.from({ length: 5 }, (_, i) => ({ ...bloqueDePrueba("texto", {}, {}, `${pre}${i}`), posicion: { col: 0, fila: i * 3, ancho: 4, alto: 3 } }));
const paginas: Pagina[] = ["p1", "p2", "p3"].map((id) => ({ id, nombre: id, icono: "", base_datos: null, filtro: null, bloques: bloques(id) }));
const tablero: Tablero = { ...tableroVacio(), paginas };

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const pintar = (p: Pagina, reducido = false) =>
  act(() => root.render(<PaginaRender tablero={tablero} pagina={p} cargas={{}} filtro={[]} columnas={12} modo="lector" movimientoReducido={reducido} resaltado={null} />));
const rejilla = () => host.querySelector<HTMLElement>(".tb-rejilla")!;

describe("movimiento de la página", () => {
  it("la primera página no se desplaza; los bloques entran escalonados con tope de 3 pasos (90 ms)", () => {
    pintar(paginas[0]);
    expect(rejilla().dataset.cambio).toBeUndefined();
    const pasos = [...host.querySelectorAll<HTMLElement>(".tb-celda")].map((c) => c.style.getPropertyValue("--i"));
    expect(pasos).toEqual(["0", "1", "2", "3", "3"]);
  });

  it("ir hacia adelante entra desde la derecha y volver, desde la izquierda", () => {
    pintar(paginas[0]);
    pintar(paginas[2]);
    expect(rejilla().dataset.cambio).toBe("si");
    expect(rejilla().style.getPropertyValue("--tb-dx")).toBe("12px");
    pintar(paginas[1]);
    expect(rejilla().style.getPropertyValue("--tb-dx")).toBe("-12px");
  });

  it("con movimiento reducido la página lo declara para que la hoja quite toda animación", () => {
    pintar(paginas[0], true);
    expect(host.querySelector(".tb-pagina")?.getAttribute("data-movimiento")).toBe("reducido");
  });
});
