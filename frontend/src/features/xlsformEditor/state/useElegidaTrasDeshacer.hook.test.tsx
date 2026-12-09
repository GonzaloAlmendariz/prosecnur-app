// @vitest-environment happy-dom
// Deshacer sin nada que deshacer no deja un pedido colgado: la edición siguiente no devuelve la selección.
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { parseBuilderStructure } from "../parsing/buildIndex";
import type { BuilderSelection, BuilderStructure } from "../types";
import { useElegidaTrasDeshacer } from "./useElegidaTrasDeshacer";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement;
let root: Root;
beforeEach(() => { vi.useFakeTimers(); host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); });

const hoja = (filas: string[][]) => parseBuilderStructure({ name: "survey", columns: ["type", "name", "label"], rows: filas });
const base = hoja([["integer", "edad", "Edad"], ["text", "nombre", "Nombre"], ["text", "dni", "DNI"]]);

let api: { recordar: () => void; setStructure: (s: BuilderStructure) => void; setSel: (s: BuilderSelection) => void; sel: BuilderSelection | null };
function Prueba() {
  const [structure, setStructure] = useState<BuilderStructure>(base);
  const [sel, setSel] = useState<BuilderSelection | null>({ kind: "survey", rowIndex: 0 });
  const recordar = useElegidaTrasDeshacer(structure, sel, setSel);
  api = { recordar, setStructure, setSel, sel };
  return null;
}

test("un deshacer vacío no devuelve la selección en la edición siguiente", () => {
  act(() => root.render(<Prueba />));
  act(() => api.recordar());
  act(() => { vi.runAllTimers(); });
  act(() => api.setSel({ kind: "survey", rowIndex: 2 }));
  act(() => api.setStructure(hoja([["integer", "edad", "Edad"], ["text", "nombre", "Nombre"], ["text", "dni", "DNI del informante"]])));
  expect(api.sel).toEqual({ kind: "survey", rowIndex: 2 });
});

test("un deshacer que mueve la pieza la vuelve a elegir donde quedó", () => {
  act(() => root.render(<Prueba />));
  act(() => api.setSel({ kind: "survey", rowIndex: 2 }));
  act(() => { api.recordar(); api.setStructure(hoja([["text", "dni", "DNI"], ["integer", "edad", "Edad"], ["text", "nombre", "Nombre"]])); });
  expect(api.sel).toEqual({ kind: "survey", rowIndex: 0 });
});
