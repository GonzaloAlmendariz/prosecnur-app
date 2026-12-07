// @vitest-environment happy-dom
// Cómo se arma una regla en la pestaña Restricciones (Gonzalo, 2026-12-07: las restricciones se construyen en su
// pestaña, no en la ficha, y tiene que ser más natural). Mata: abrir en piezas una regla de todos los días que la
// regla guiada arma en un paso, esconder la regla guiada detrás de "Editar como texto" como antes, u ofrecerla a un
// tipo que no la tiene.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { BuilderNode } from "../types";
import { ALCANCE_VACIO } from "../kit/ContextoReglas";
import { EditorRestriccion, formaInicialRegla, opcionesFormaRegla } from "./EditorRestriccion";
import { formaInicialCalculo } from "./PestanaCalculos";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("la forma en que abre el editor", () => {
  test("una regla de todos los días abre guiada; una condición, con piezas; lo que las piezas no leen, escrita", () => {
    expect(formaInicialRegla("integer", "", true, false)).toBe("guiada");
    expect(formaInicialRegla("integer", ". >= 18 and . <= 99", true, false)).toBe("guiada");
    expect(formaInicialRegla("integer", ". <= ${total}", true, false)).toBe("piezas");
    expect(formaInicialRegla("integer", ". <= ${total}", false, false)).toBe("expresion");
    expect(formaInicialRegla("select_one", "", true, false)).toBe("piezas");
    // Lo que quedó a medio armar con piezas manda: se retoma ahí.
    expect(formaInicialRegla("integer", "", true, true)).toBe("piezas");
  });
  test("la regla guiada solo se ofrece donde el tipo la tiene", () => {
    expect(opcionesFormaRegla("integer").map((o) => o.label)).toEqual(["Regla guiada", "Con piezas", "Expresión XLSForm"]);
    expect(opcionesFormaRegla("select_one").map((o) => o.label)).toEqual(["Con piezas", "Expresión XLSForm"]);
  });
  test("un cálculo vacío o reconocido abre guiado; otro, con piezas o escrito", () => {
    expect(formaInicialCalculo(true, false, true, false, true)).toBe("guiado");
    expect(formaInicialCalculo(false, true, true, false, true)).toBe("guiado");
    expect(formaInicialCalculo(false, false, true, false, true)).toBe("piezas");
    expect(formaInicialCalculo(false, false, false, false, true)).toBe("expresion");
    expect(formaInicialCalculo(true, false, true, false, false)).toBe("piezas");
  });
});

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  window.matchMedia = ((media: string) => ({
    matches: false, media, onchange: null, addListener: () => undefined, removeListener: () => undefined,
    addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => false,
  })) as typeof window.matchMedia;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); });

const pregunta = (campos: Partial<BuilderNode>): BuilderNode =>
  ({ rowIndex: 3, depth: 0, kind: "question", label: "Personas", name: "personas", sectionId: "", typeInfo: { raw: "integer", base: "integer", listName: "" },
    required: false, relevant: "", constraint: "", calculation: "", choiceFilter: "", hint: "", appearance: "", ...campos }) as BuilderNode;

const teclear = (el: HTMLInputElement, v: string) => act(() => {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  set.call(el, v);
  el.dispatchEvent(new Event("input", { bubbles: true }));
});

describe("regla guiada en la pestaña", () => {
  test("sin regla, un número abre el rango a la vista y al aplicar escribe la regla y su mensaje", () => {
    const escrito: Record<string, string>[] = [];
    act(() => root.render(
      <EditorRestriccion node={pregunta({})} structure={null} scope={ALCANCE_VACIO} catalogs={[]}
        onCampo={() => undefined} onCampos={(c) => escrito.push(c)} />,
    ));
    const marcada = document.querySelector('[role="radio"][aria-checked="true"]');
    expect(marcada?.textContent).toBe("Regla guiada");
    teclear(document.querySelector<HTMLInputElement>('input[aria-label="Desde"]')!, "1");
    teclear(document.querySelector<HTMLInputElement>('input[aria-label="Hasta"]')!, "20");
    act(() => { Array.from(document.querySelectorAll("button")).find((b) => b.textContent?.trim() === "Aplicar")!.click(); });
    expect(escrito).toHaveLength(1);
    expect(escrito[0]!.constraint).toBe(". >= 1 and . <= 20");
    expect(escrito[0]!.constraint_message).toMatch(/1.*20/);
  });

  test("una regla que la guiada no entiende avisa que aplicar otra la reemplaza", () => {
    act(() => root.render(
      <EditorRestriccion node={pregunta({ constraint: ". != 0 or . = 99" })} structure={null} scope={ALCANCE_VACIO} catalogs={[]}
        onCampo={() => undefined} onCampos={() => undefined} />,
    ));
    act(() => { Array.from(document.querySelectorAll('[role="radio"]')).find((r) => r.textContent === "Regla guiada")!.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    expect(document.body.textContent).toContain("al aplicar una, se reemplaza");
  });
});
