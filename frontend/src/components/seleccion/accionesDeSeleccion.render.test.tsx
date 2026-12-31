// @vitest-environment happy-dom
import { act, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { AccionesDeSeleccion } from "./AccionesDeSeleccion";
import { CasillaDeSeleccion } from "./CasillaDeSeleccion";
import { accionesPara, type AccionDeSeleccion } from "./accionesModelo";
import { useSeleccionDeFilas } from "./useSeleccionDeFilas";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const enviar = vi.fn();
const quitar = vi.fn();
let host: HTMLDivElement;
let root: Root;

function Tabla({ claves }: { claves: string[] }) {
  const marco = useRef<HTMLDivElement>(null);
  const seleccion = useSeleccionDeFilas(claves);
  const acciones: AccionDeSeleccion[] = [
    { id: "quitar", rotulo: "Quitar de la supervisión", aplica: seleccion.elegidas.length, peligro: true, ejecutar: quitar },
    { id: "enviar", rotulo: "Enviar a supervisión", aplica: seleccion.elegidas.length, ejecutar: () => enviar(seleccion.elegidas) },
    { id: "nada", rotulo: "Superponer", aplica: 0, ejecutar: vi.fn() },
  ];
  return (
    <div ref={marco}>
      <CasillaDeSeleccion seleccion={seleccion} nombre="Todas" />
      {claves.map((clave) => <CasillaDeSeleccion key={clave} seleccion={seleccion} clave={clave} nombre={clave} />)}
      <AccionesDeSeleccion seleccion={seleccion} acciones={acciones} unidad={["caso", "casos"]} marco={marco} />
    </div>
  );
}

const casilla = (nombre: string) => host.querySelector<HTMLButtonElement>(`[role="switch"][aria-label="${nombre}"]`)!;
const campo = () => document.querySelector<HTMLInputElement>('[role="combobox"]');
const opciones = () => [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent);
const clic = (nombre: string, shiftKey = false) => act(() => { casilla(nombre).dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, shiftKey })); });
const tecla = (nodo: Element, key: string) => act(() => { nodo.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })); });
const pintar = (claves: string[]) => act(() => root.render(<Tabla claves={claves} />));

beforeEach(() => {
  enviar.mockReset();
  quitar.mockReset();
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("acciones sobre las filas elegidas", () => {
  test("con Mayús se elige el tramo y al escribir se abre el menú con esa letra", () => {
    pintar(["A", "B", "C", "D"]);
    expect(host.textContent).toBe("");
    clic("A");
    clic("C", true);
    expect(host.textContent).toContain("3 casos seleccionados");
    casilla("C").focus();
    tecla(casilla("C"), "s");
    expect(campo()?.value).toBe("s");
    expect(document.activeElement).toBe(campo());
    // Lo que retira va al final y lo que no aplica no se ofrece.
    expect(opciones()).toEqual(["Enviar a supervisión3 casosIntro", "Quitar de la supervisión3 casos"]);
    tecla(campo()!, "Enter");
    expect(enviar).toHaveBeenCalledWith(["A", "B", "C"]);
    expect(quitar).not.toHaveBeenCalled();
  });

  test("Escape cierra el menú y devuelve el foco a la fila, y otra vez quita la selección", () => {
    pintar(["A", "B"]);
    clic("B");
    casilla("B").focus();
    tecla(casilla("B"), "q");
    tecla(campo()!, "Escape");
    expect(document.activeElement).toBe(casilla("B"));
    expect(host.textContent).toContain("1 caso seleccionado");
    tecla(casilla("B"), "Escape");
    expect(casilla("B").getAttribute("aria-checked")).toBe("false");
  });

  test("un filtro deja fuera de la acción lo que ya no se ve", () => {
    pintar(["A", "B", "C"]);
    clic("A");
    expect(casilla("Todas").getAttribute("aria-checked")).toBe("mixed");
    clic("Todas");
    expect(casilla("Todas").getAttribute("aria-checked")).toBe("true");
    expect(host.querySelector('input[type="checkbox"]')).toBeNull();
    expect(host.textContent).toContain("3 casos seleccionados");
    pintar(["B"]);
    expect(host.textContent).toContain("1 caso seleccionado");
  });

  test("la búsqueda no distingue tildes y usa los otros nombres de la acción", () => {
    const una: AccionDeSeleccion = { id: "x", rotulo: "Enviar a supervisión", sinonimos: ["marcar"], aplica: 2, ejecutar: vi.fn() };
    expect(accionesPara([una], "SUPERVISION env")).toEqual([una]);
    expect(accionesPara([una], "marc")).toEqual([una]);
    expect(accionesPara([una], "borrar")).toEqual([]);
  });
});
