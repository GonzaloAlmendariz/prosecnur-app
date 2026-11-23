// @vitest-environment happy-dom
/**
 * Cita recién añadida (punto 9 de la revisión de la vista de armado): sin texto se dibujaba como una caja vacía. En
 * el editor muestra su texto de sitio; en Presentar, Lectura e impresión no se dibuja.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { ElementoCita } from "../modelo/tipos";
import { citaConTexto, PiezasDeTexto, SITIO_DE_CITA } from "./CapaDePresentacion";

const cita = (texto: string): ElementoCita => ({ id: "c1", tipo: "cita", texto, autor: "Autor", lugar: null });

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  root = createRoot(host);
});
afterEach(() => act(() => root.unmount()));

describe("cita sin texto", () => {
  it("fuera de la edición no se dibuja, ni siquiera con autor", () => {
    expect(citaConTexto(cita("  "))).toBe(false);
    act(() => root.render(<PiezasDeTexto piezas={[{ tipo: "cita", elemento: cita("  ") }]} />));
    expect(host.querySelector(".tb-esc-cita")).toBeNull();
  });

  it("en el editor muestra su texto de sitio y se puede elegir por su elemento", () => {
    act(() => root.render(<PiezasDeTexto piezas={[{ tipo: "cita", elemento: cita("") }]} edicion />));
    const figura = host.querySelector(".tb-esc-cita.is-vacia");
    expect(figura?.getAttribute("data-elemento")).toBe("c1");
    expect(figura?.textContent).toBe(SITIO_DE_CITA);
  });

  it("con texto se dibuja entre comillas, en el editor y fuera", () => {
    for (const edicion of [true, false]) {
      act(() => root.render(<PiezasDeTexto piezas={[{ tipo: "cita", elemento: cita("Llegamos sin nada") }]} edicion={edicion} />));
      expect(host.querySelector(".tb-esc-cita blockquote")?.textContent).toBe('"Llegamos sin nada"');
    }
  });
});
