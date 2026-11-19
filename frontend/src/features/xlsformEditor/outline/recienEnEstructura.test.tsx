// @vitest-environment happy-dom
// Lo recién agregado en la Estructura: la pieza nueva entra marcada aunque insertarla en medio renumere las que le
// siguen; renombrar, reordenar o abrir otro formulario no marcan nada.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { parseBuilderStructure } from "../parsing/buildIndex";
import type { XlsformEditorSheet } from "../types";
import { SurveyOutline } from "./SurveyOutline";
import { codigosDeEstructura } from "./useRecienEnEstructura";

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

const hoja = (rows: string[][]): XlsformEditorSheet => ({ name: "survey", columns: ["type", "name", "label", "relevant"], rows });
const fila = (name: string): string[] => ["text", name, `Pregunta ${name}`, ""];
const nada = () => undefined;

function pintar(rows: string[][], formularioId = "f1") {
  act(() =>
    root.render(
      <SurveyOutline structure={parseBuilderStructure(hoja(rows))} selection={null} formularioId={formularioId}
        onSelect={nada} onMoveUp={nada} onMoveDown={nada} onApplyMove={nada} />,
    ),
  );
}
const marcadas = () => [...host.querySelectorAll("[data-recien-agregado]")].map((n) => n.getAttribute("data-outline-row"));

describe("Estructura, piezas recién agregadas", () => {
  test("el formulario que carga no marca ninguna pieza", () => {
    pintar([fila("a"), fila("b")]);
    expect(marcadas()).toEqual([]);
  });

  test("insertar en medio marca la pieza nueva y no la última, que solo cambió de fila", () => {
    pintar([fila("a"), fila("b"), fila("c")]);
    pintar([fila("a"), fila("nueva"), fila("b"), fila("c")]);
    expect(marcadas()).toEqual(["1"]);
  });

  test("agregar al final marca la pieza nueva", () => {
    pintar([fila("a")]);
    pintar([fila("a"), fila("b")]);
    expect(marcadas()).toEqual(["1"]);
  });

  test("una sección nueva marca su cabecera", () => {
    pintar([fila("a")]);
    pintar([fila("a"), ["begin_group", "g", "Grupo", ""], ["end_group", "", "", ""]]);
    expect(marcadas()).toEqual(["1"]);
  });

  test("la marca se apaga a los 600 ms", () => {
    pintar([fila("a")]);
    pintar([fila("a"), fila("b")]);
    act(() => { vi.advanceTimersByTime(700); });
    expect(marcadas()).toEqual([]);
  });

  test("renombrar el código de una pieza no marca nada", () => {
    pintar([fila("a"), fila("b")]);
    pintar([fila("a"), fila("b_nuevo")]);
    expect(marcadas()).toEqual([]);
  });

  test("reordenar las piezas no marca nada", () => {
    pintar([fila("a"), fila("b"), fila("c")]);
    pintar([fila("c"), fila("a"), fila("b")]);
    expect(marcadas()).toEqual([]);
  });

  test("abrir otro formulario, con más piezas, no marca ninguna", () => {
    pintar([fila("a")], "f1");
    pintar([fila("x"), fila("y")], "f2");
    expect(marcadas()).toEqual([]);
  });

  test("códigos repetidos o vacíos no desajustan la lectura", () => {
    const structure = parseBuilderStructure(hoja([fila("a"), fila("a"), ["note", "", "Aviso", ""]]));
    expect(codigosDeEstructura(structure)).toEqual(["a"]);
    expect(codigosDeEstructura(null)).toEqual([]);
  });
});
