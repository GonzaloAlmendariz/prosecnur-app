// @vitest-environment happy-dom
// El lienzo sigue a la fila cuando esta cambia por fuera del armador (deshacer o rehacer del libro, otra edición),
// hallazgo del verificador, 2026-12-03: el lienzo mostraba B con la fila en A y la siguiente pieza reescribía B.
// Se monta en StrictMode como la app en desarrollo: el primer arreglo mutaba una ref en el render y fallaba ahí.
import { StrictMode, act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { BuilderNode } from "../../types";
import { EditorCalculoPiezas, EditorRestriccionPiezas } from "./EditorPiezas";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

const pregunta = (campos: Partial<BuilderNode>): BuilderNode =>
  ({ rowIndex: 3, depth: 0, kind: "question", label: "Edad", name: "edad", sectionId: "", typeInfo: { raw: "integer", base: "integer", listName: "" },
    required: false, relevant: "", constraint: "", calculation: "", choiceFilter: "", hint: "", appearance: "", ...campos }) as BuilderNode;
const expresion = () => host.querySelector(".editor-piezas__codigo code")?.textContent ?? "";

describe("el armador sigue a la fila cuando cambia por fuera", () => {
  test("Restricciones: deshacer el libro vuelve a pintar el lienzo con la regla de la fila", () => {
    const escrituras: string[] = [];
    const pintar = (constraint: string) => act(() => root.render(<StrictMode>
      <EditorRestriccionPiezas key="fila-3" node={pregunta({ constraint })} structure={null} catalogs={[]} editorTexto={<p>texto</p>} onCampo={(_c, v) => escrituras.push(v)} />
    </StrictMode>));
    pintar(". > 5");
    expect(expresion()).toBe(". > 5");
    pintar(". > 10");
    expect(expresion()).toBe(". > 10");
    expect(escrituras).toEqual([]);
  });

  test("Restricciones: una regla externa que no se abre como piezas pasa a texto", () => {
    const pintar = (constraint: string) => act(() => root.render(<StrictMode>
      <EditorRestriccionPiezas key="fila-3" node={pregunta({ constraint })} structure={null} catalogs={[]} editorTexto={<p>texto</p>} onCampo={() => undefined} />
    </StrictMode>));
    pintar(". > 5");
    pintar("regex(., '^(10|20)[0-9]{9}$')");
    expect(host.querySelector(".editor-piezas--texto")).not.toBeNull();
  });

  test("Cálculos: deshacer el libro vuelve a pintar el lienzo con la fórmula de la fila", () => {
    const calculo = (calculation: string) => pregunta({ kind: "calculate", name: "total", typeInfo: { raw: "calculate", base: "calculate", listName: "" }, calculation });
    const pintar = (calculation: string) => act(() => root.render(<StrictMode>
      <EditorCalculoPiezas key="fila-3" node={calculo(calculation)} structure={null} catalogs={[]} editorTexto={<p>texto</p>} enTexto={false} onTexto={() => undefined} onBorrador={() => undefined} onCampo={() => undefined} />
    </StrictMode>));
    pintar("round(5, 1)");
    expect(expresion()).toBe("round(5, 1)");
    pintar("round(7, 1)");
    expect(expresion()).toBe("round(7, 1)");
  });
});
