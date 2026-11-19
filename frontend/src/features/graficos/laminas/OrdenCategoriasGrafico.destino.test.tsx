// @vitest-environment happy-dom
// Orden de las categorías: al arrastrar, la fila bajo el puntero muestra la línea de inserción (antes si la categoría
// viene de abajo, después si viene de arriba) y la marca se retira al soltar o al terminar el arrastre.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GraficosCategorias } from "../../../api/graficos";
import { OrdenCategoriasGrafico } from "./OrdenCategoriasGrafico";

const datos: GraficosCategorias = {
  var: "p7", base: "", pregunta: "", ordinal: false, tipo: "select_one", modo_recetario: "frecuencia",
  categorias: [
    { codigo: "1", etiqueta: "Alfa", n: 3, pct: 0.3, residual: false },
    { codigo: "2", etiqueta: "Beta", n: 5, pct: 0.5, residual: false },
    { codigo: "3", etiqueta: "Gama", n: 1, pct: 0.1, residual: false },
  ],
  orden: { recetario: ["1", "2", "3"], instrumento: ["1", "2", "3"], frecuencia: ["1", "2", "3"] },
  avisos: [],
};
vi.mock("./useCategoriasGrafico", () => ({ useCategoriasGrafico: () => ({ fase: "lista", datos, reintentar: () => undefined }) }));
vi.mock("../store", () => ({ usePlanStore: (sel: (s: { plan: { rotulos_cortos?: Record<string, string> } }) => unknown) => sel({ plan: {} }) }));

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root.render(
    <OrdenCategoriasGrafico variable="b$p7" graficador="p_barras_categoricas" args={{ var: "p7" }} scope="active" onCambio={() => undefined} />,
  ));
});
afterEach(() => { act(() => root.unmount()); host.remove(); });

const filas = () => [...host.querySelectorAll<HTMLElement>(".pulso-f6-orden-item")];
const marcas = () => filas().map((f) => /is-destino-(antes|despues)/.exec(f.className)?.[1] ?? null);
function evento(tipo: string, destino: Element) {
  const e = new Event(tipo, { bubbles: true, cancelable: true });
  Object.defineProperty(e, "dataTransfer", { value: { effectAllowed: "", dropEffect: "", setData: () => undefined } });
  act(() => { destino.dispatchEvent(e); });
}

describe("marca de destino en Orden de las categorías", () => {
  it("sin arrastre no hay marca", () => {
    expect(marcas()).toEqual([null, null, null]);
  });

  it("venir de arriba marca el borde de abajo de la fila bajo el puntero; de abajo, el de arriba", () => {
    evento("dragstart", filas()[0]);
    evento("dragover", filas()[2]);
    expect(marcas()).toEqual([null, null, "despues"]);
    evento("dragover", filas()[1]);
    expect(marcas()).toEqual([null, "despues", null]);
    evento("dragend", filas()[0]);
    evento("dragstart", filas()[2]);
    evento("dragover", filas()[0]);
    expect(marcas()).toEqual(["antes", null, null]);
  });

  it("sobre la propia fila tomada no hay marca, y terminar el arrastre la retira", () => {
    evento("dragstart", filas()[1]);
    evento("dragover", filas()[1]);
    expect(marcas()).toEqual([null, null, null]);
    evento("dragover", filas()[0]);
    expect(marcas()).toEqual(["antes", null, null]);
    evento("dragend", filas()[1]);
    expect(marcas()).toEqual([null, null, null]);
  });
});
