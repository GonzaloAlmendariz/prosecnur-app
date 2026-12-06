// @vitest-environment happy-dom
// M5 de la capacitación (2026-12-03): Enter en una opción guarda y pasa a la siguiente; en la última, pide otra.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { CatalogSummary } from "../types";
import { EditorLista } from "./EditorLista";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const nada = () => {};
const lista: CatalogSummary = { listName: "si_no", title: "si_no", items: [{ rowIndex: 3, name: "1", label: "Sí" }, { rowIndex: 4, name: "2", label: "" }] };

function pintar(onCambio: (fila: number, v: { label: string; name: string }) => void, onSiguiente: (fila: number) => void) {
  act(() =>
    root.render(
      <EditorLista lista={lista} usos={1} onRename={nada} onAgregar={nada} onSiguiente={onSiguiente} onCambio={onCambio}
        onQuitar={nada} onMover={nada} onBorrarLista={nada} />,
    ),
  );
}

function escribir(campo: HTMLInputElement, valor: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    campo.focus();
    setter.call(campo, valor);
    campo.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const enter = (campo: HTMLInputElement) =>
  act(() => { campo.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); });
const etiquetas = () => [...host.querySelectorAll<HTMLInputElement>("input.xfo-fila__etiqueta")];

describe("EditorLista, Enter en una opción (M5)", () => {
  test("guarda el texto y después pide la opción siguiente", () => {
    const orden: string[] = [];
    pintar((fila, v) => orden.push(`cambio ${fila} ${v.label}`), (fila) => orden.push(`siguiente ${fila}`));
    const segunda = etiquetas()[1]!;
    escribir(segunda, "No");
    enter(segunda);
    expect(orden).toEqual(["cambio 4 No", "siguiente 4"]);
  });

  test("también desde el código, y una opción ya guardada no repite el cambio", () => {
    const siguiente = vi.fn();
    const cambio = vi.fn();
    pintar(cambio, siguiente);
    const codigo = host.querySelectorAll<HTMLInputElement>("input.xfo-fila__codigo")[0]!;
    act(() => codigo.focus());
    enter(codigo);
    expect(cambio).not.toHaveBeenCalled();
    expect(siguiente).toHaveBeenCalledWith(3);
  });

  test("una opción sin texto no abre otra", () => {
    const siguiente = vi.fn();
    pintar(nada, siguiente);
    const vacia = etiquetas()[1]!;
    act(() => vacia.focus());
    enter(vacia);
    expect(siguiente).not.toHaveBeenCalled();
  });
});
