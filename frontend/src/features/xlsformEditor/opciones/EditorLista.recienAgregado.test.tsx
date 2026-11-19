// @vitest-environment happy-dom
// Lo recién agregado en "Listas de opciones": la opción nueva entra marcada y nada más. Renombrar, reordenar o abrir
// otra lista no cuentan como agregar, y el foco que la lista ya pone en el campo nuevo no cambia.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { CatalogSummary } from "../types";
import { EditorLista } from "./EditorLista";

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

const nada = () => {};
const item = (rowIndex: number, name: string, label = name) => ({ rowIndex, name, label });
const lista = (listName: string, items: CatalogSummary["items"]): CatalogSummary => ({ listName, title: listName, items });

function pintar(l: CatalogSummary, enfocar: { rowIndex: number; campo: "etiqueta" | "asa" } | null = null) {
  act(() =>
    root.render(
      <EditorLista lista={l} usos={1} onRename={nada} onAgregar={nada} onCambio={nada} onQuitar={nada} onMover={nada}
        onBorrarLista={nada} enfocar={enfocar} onEnfocado={nada} />,
    ),
  );
}
const marcadas = () =>
  [...host.querySelectorAll("[data-recien-agregado]")].map((n) => (n.querySelector("input.xfo-fila__codigo") as HTMLInputElement).value);

describe("EditorLista, opciones recién agregadas", () => {
  test("la lista que carga no marca ninguna opción", () => {
    pintar(lista("sexo", [item(3, "h"), item(4, "m")]));
    expect(marcadas()).toEqual([]);
  });

  test("agregar una opción marca solo la fila nueva", () => {
    pintar(lista("sexo", [item(3, "h"), item(4, "m")]));
    pintar(lista("sexo", [item(3, "h"), item(4, "m"), item(5, "opcion_3", "")]));
    expect(marcadas()).toEqual(["opcion_3"]);
  });

  test("agregar la primera opción a una lista vacía la marca", () => {
    pintar(lista("nueva", []));
    pintar(lista("nueva", [item(0, "opcion_1", "")]));
    expect(marcadas()).toEqual(["opcion_1"]);
  });

  test("la marca se apaga a los 600 ms", () => {
    pintar(lista("sexo", [item(3, "h")]));
    pintar(lista("sexo", [item(3, "h"), item(4, "m")]));
    expect(marcadas()).toEqual(["m"]);
    act(() => { vi.advanceTimersByTime(700); });
    expect(marcadas()).toEqual([]);
  });

  test("renombrar la etiqueta o el código de una opción no marca nada", () => {
    pintar(lista("sexo", [item(3, "h", "Hombre"), item(4, "m", "Mujer")]));
    pintar(lista("sexo", [item(3, "h", "Varón"), item(4, "m", "Mujer")]));
    expect(marcadas()).toEqual([]);
    pintar(lista("sexo", [item(3, "var", "Varón"), item(4, "m", "Mujer")]));
    expect(marcadas()).toEqual([]);
  });

  test("reordenar las opciones no marca nada", () => {
    pintar(lista("sexo", [item(3, "h"), item(4, "m"), item(5, "o")]));
    pintar(lista("sexo", [item(3, "o"), item(4, "h"), item(5, "m")]));
    expect(marcadas()).toEqual([]);
  });

  test("quitar una opción no marca nada", () => {
    pintar(lista("sexo", [item(3, "h"), item(4, "m"), item(5, "o")]));
    pintar(lista("sexo", [item(3, "h"), item(4, "o")]));
    expect(marcadas()).toEqual([]);
  });

  test("abrir otra lista, con más opciones, no marca ninguna", () => {
    pintar(lista("sexo", [item(3, "h")]));
    pintar(lista("edad", [item(8, "a"), item(9, "b"), item(10, "c")]));
    expect(marcadas()).toEqual([]);
  });

  test("el campo nuevo conserva el foco que la lista le pone", () => {
    pintar(lista("sexo", [item(3, "h")]));
    pintar(lista("sexo", [item(3, "h"), item(4, "opcion_2", "")]), { rowIndex: 4, campo: "etiqueta" });
    const nueva = host.querySelectorAll<HTMLInputElement>("input.xfo-fila__etiqueta")[1];
    expect(document.activeElement).toBe(nueva);
  });
});
