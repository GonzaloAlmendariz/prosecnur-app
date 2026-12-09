// @vitest-environment happy-dom
// Deshacer el cambio de código de la pieza abierta (Cálculos) deja el foco en su código anterior, no en uno que ya no existe.
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { parseBuilderStructure } from "../parsing/buildIndex";
import type { BuilderStructure } from "../types";
import { useFocoTrasDeshacer } from "./useFocoTrasDeshacer";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement;
let root: Root;
beforeEach(() => { vi.useFakeTimers(); host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); });

const hoja = (nombre: string) => parseBuilderStructure({ name: "survey", columns: ["type", "name", "calculation"], rows: [["integer", "edad", ""], ["calculate", nombre, "${edad} >= 18"]] });

let api: { recordar: () => void; setStructure: (s: BuilderStructure) => void; foco: string | null };
function Prueba() {
  const [structure, setStructure] = useState<BuilderStructure>(hoja("mayor_de_edad"));
  const [foco, setFoco] = useState<string | null>("mayor_de_edad");
  const recordar = useFocoTrasDeshacer(structure, foco, setFoco);
  api = { recordar, setStructure, foco };
  return null;
}

test("al deshacer un cambio de código, el foco sigue a la pieza por su fila", () => {
  act(() => root.render(<Prueba />));
  act(() => { api.recordar(); api.setStructure(hoja("calculo_1")); });
  expect(api.foco).toBe("calculo_1");
});

test("un deshacer que no toca la pieza enfocada deja el foco igual", () => {
  act(() => root.render(<Prueba />));
  act(() => { api.recordar(); api.setStructure(hoja("mayor_de_edad")); });
  expect(api.foco).toBe("mayor_de_edad");
});

test("sin deshacer pedido, un cambio de código no mueve el foco", () => {
  act(() => root.render(<Prueba />));
  act(() => api.recordar());
  act(() => { vi.runAllTimers(); });
  act(() => api.setStructure(hoja("calculo_1")));
  expect(api.foco).toBe("mayor_de_edad");
});
