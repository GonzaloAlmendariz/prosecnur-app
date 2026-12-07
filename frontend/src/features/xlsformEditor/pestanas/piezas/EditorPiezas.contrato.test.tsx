// @vitest-environment happy-dom
// Contrato de la conexión del armador con la fila (verificador, 2026-12-03), con y sin StrictMode:
// (b) una escritura del propio armador no relee el lienzo ni pierde el borrador con huecos;
// (c) el modo texto no se interrumpe mientras se edita ahí;
// (d) un cambio externo de la fila (deshacer del libro, otra edición) se refleja en el lienzo, también en Cálculos.
import { act, StrictMode, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { BuilderNode } from "../../types";
import { EditorCalculoPiezas, EditorRestriccionPiezas } from "./EditorPiezas";
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
window.matchMedia = ((m: string) => ({ matches: m.includes("reduced-motion"), media: m, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false })) as typeof window.matchMedia;
let host: HTMLDivElement; let root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); document.body.innerHTML = ""; });
const pregunta = (c: Partial<BuilderNode>): BuilderNode => ({ rowIndex: 3, depth: 0, kind: "question", label: "Edad", name: "edad", sectionId: "", typeInfo: { raw: "integer", base: "integer", listName: "" }, required: false, relevant: "", constraint: "", calculation: "", choiceFilter: "", hint: "", appearance: "", ...c }) as BuilderNode;
const expresion = () => host.querySelector(".editor-piezas__codigo code")?.textContent ?? "";
const boton = (n: string) => Array.from(host.querySelectorAll<HTMLButtonElement>("button")).find((x) => x.getAttribute("aria-label") === n || x.textContent?.trim() === n)!;
const clic = (el: Element) => act(() => { (el as HTMLElement).click(); });
let filaActual = ""; const escrituras: string[] = [];
let externo: (v: string) => void = () => undefined;
function ArnesR({ inicial, textoEditable }: { inicial: string; textoEditable?: boolean }) {
  const [c, setC] = useState(inicial); filaActual = c; externo = setC;
  return <EditorRestriccionPiezas key="f3" node={pregunta({ constraint: c })} structure={null} catalogs={[]}
    editorTexto={textoEditable ? <textarea data-t="" value={c} onChange={(e) => setC(e.target.value)} /> : <p>t</p>}
    onCampo={(f, v) => { if (f === "constraint") { escrituras.push(v); setC(v); } }} />;
}
for (const estricto of [false, true]) {
  const W = ({ children }: { children: React.ReactNode }) => (estricto ? <StrictMode>{children}</StrictMode> : <>{children}</>);
  test(`una escritura propia no relee el lienzo (StrictMode: ${estricto})`, () => {
    escrituras.length = 0;
    act(() => root.render(<W><ArnesR inicial=". > 5" /></W>));
    const lienzo = host.querySelector(".armador-piezas");
    clic(host.querySelector('[data-camino="regla"] > .pz__x')!);
    expect(filaActual).toBe("");
    expect(host.querySelector(".armador-piezas")).toBe(lienzo);
    expect(boton("Deshacer").disabled).toBe(false);
    clic(boton("Deshacer"));
    expect(filaActual).toBe(". > 5");
    expect(host.querySelector(".armador-piezas")).toBe(lienzo);
    const y = Array.from(host.querySelectorAll<HTMLButtonElement>("button")).find((b) => (b.getAttribute("aria-label") ?? "").includes("se cumplen todas"))!;
    clic(y);
    expect(escrituras).toEqual(["", ". > 5"]);
    expect(filaActual).toBe(". > 5");
    expect(host.querySelector(".editor-piezas__falta")).not.toBeNull();
    expect(host.querySelector(".armador-piezas")).toBe(lienzo);
  });
  test(`la fila que cambia por fuera se refleja en el lienzo (StrictMode: ${estricto})`, () => {
    act(() => root.render(<W><ArnesR inicial=". > 5" /></W>));
    const y = Array.from(host.querySelectorAll<HTMLButtonElement>("button")).find((b) => (b.getAttribute("aria-label") ?? "").includes("se cumplen todas"))!;
    clic(y);
    act(() => externo(". > 9")); expect(expresion()).toBe(". > 9");
    act(() => externo(". > 5")); expect(expresion()).toBe(". > 5");
    act(() => externo("")); expect(expresion()).toBe("");
    act(() => externo(". > 5")); expect(expresion()).toBe(". > 5");
    act(() => externo("regex(., '^x')")); expect(host.querySelector(".editor-piezas--texto")).not.toBeNull();
  });
  test(`la fórmula que cambia por fuera se refleja en el lienzo (StrictMode: ${estricto})`, () => {
    const pintarC = (c: string) => act(() => root.render(<W><EditorCalculoPiezas key="c3" node={pregunta({ kind: "calculate", name: "total", typeInfo: { raw: "calculate", base: "calculate", listName: "" }, calculation: c })} structure={null} catalogs={[]} editorTexto={<p>t</p>} enTexto={false} onTexto={() => undefined} onBorrador={() => undefined} onCampo={() => undefined} /></W>));
    pintarC("round(5, 1)"); pintarC("round(7, 1)"); expect(expresion()).toBe("round(7, 1)");
    pintarC("round(5, 1)"); expect(expresion()).toBe("round(5, 1)");
  });
  test(`el modo texto no se interrumpe al editar ahí (StrictMode: ${estricto})`, () => {
    act(() => root.render(<W><ArnesR inicial=". > 5" textoEditable /></W>));
    clic(boton("Editar como texto"));
    const ta = host.querySelector<HTMLTextAreaElement>("textarea[data-t]")!;
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
    for (const v of [". > 50", "regex(., '^x')", ". > 7"]) {
      act(() => { setter.call(ta, v); ta.dispatchEvent(new Event("input", { bubbles: true })); });
      expect(filaActual).toBe(v);
      expect(host.querySelector(".editor-piezas--texto")).not.toBeNull();
      expect(host.querySelector("textarea[data-t]")).toBe(ta);
    }
    clic(boton("Armar con bloques"));
    expect(expresion()).toBe(". > 7");
  });
}
