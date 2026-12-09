// @vitest-environment happy-dom
/**
 * "N sin terminar" en la barra del lienzo: no se dibuja sin pendientes, cuenta los del tablero entero y cada clic elige
 * el siguiente; si está en otra página, la abre antes.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useSeleccionStore } from "../../estado/useSeleccionStore";
import type { Bloque, Pagina, Tablero } from "../../modelo/tipos";
import { BotonSinTerminar } from "./BotonSinTerminar";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root;
let contenedor: HTMLDivElement;

beforeEach(() => {
  contenedor = document.createElement("div");
  document.body.appendChild(contenedor);
  raiz = createRoot(contenedor);
  useSeleccionStore.getState().seleccionar(null);
});

afterEach(() => {
  act(() => raiz.unmount());
  document.body.innerHTML = "";
});

const texto = (id: string, fila: number, escrito: boolean): Bloque => ({
  id,
  tipo: "texto",
  posicion: { col: 0, fila, ancho: 4, alto: 2 },
  consulta: null,
  aspecto: escrito ? { texto: "Hola" } : {},
  interaccion: {},
  animacion: {},
});
const pagina = (id: string, bloques: Bloque[]): Pagina => ({ id, nombre: id, icono: "", base_datos: null, filtro: null, bloques });
const tablero = (paginas: Pagina[]) => ({ paginas }) as unknown as Tablero;

describe("bloques sin terminar en la barra del lienzo", () => {
  it("sin pendientes no se dibuja", () => {
    const t = tablero([pagina("A", [texto("a1", 0, true)])]);
    act(() => raiz.render(<BotonSinTerminar tablero={t} pagina={t.paginas[0]} onPagina={vi.fn()} />));
    expect(contenedor.querySelector(".tablero-sin-terminar")).toBeNull();
  });

  it("cuenta los del tablero, elige el siguiente y abre su página si está en otra", () => {
    const t = tablero([pagina("A", [texto("a1", 0, false), texto("a2", 2, true)]), pagina("B", [texto("b1", 0, false)])]);
    const onPagina = vi.fn();
    act(() => raiz.render(<BotonSinTerminar tablero={t} pagina={t.paginas[0]} onPagina={onPagina} />));
    const boton = contenedor.querySelector<HTMLButtonElement>(".tablero-sin-terminar");
    expect(boton?.querySelector(".tablero-sin-terminar-texto")?.textContent).toBe("2 sin terminar");
    expect(boton?.getAttribute("aria-label")).toBe("2 bloques sin terminar: ir al siguiente");
    act(() => boton?.click());
    expect(useSeleccionStore.getState().ids).toEqual(["a1"]);
    expect(onPagina).not.toHaveBeenCalled();
    act(() => boton?.click());
    expect(onPagina).toHaveBeenCalledWith("B");
    expect(useSeleccionStore.getState().ids).toEqual(["b1"]);
  });
});
