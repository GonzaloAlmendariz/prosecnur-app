// @vitest-environment happy-dom
// Arrastre en el armador por piezas (Gonzalo, 2026-12-07: "en los constructores no estaba funcionando el drag and
// drop"). Una pieza puesta solo se movía desde un asa que no se veía, y las piezas dentro de otra no tenían asa;
// "Exigir solo cuando" no recibía una condición arrastrada; y el estado del arrastre cambiaba la paleta dentro de
// dragstart, lo que corre la pieza bajo el puntero y deja que el navegador cancele el arrastre.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { BuilderNode } from "../../../types";
import { EditorRestriccionPiezas } from "../EditorPiezas";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  window.matchMedia = ((media: string) => ({
    matches: media.includes("reduced-motion"), media, onchange: null, addListener: () => undefined, removeListener: () => undefined,
    addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => false,
  })) as typeof window.matchMedia;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  vi.useRealTimers();
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
});

const q = <E extends Element = HTMLElement>(sel: string): E => {
  const el = document.querySelector<E>(sel);
  if (!el) throw new Error(`No está: ${sel}`);
  return el;
};
const datos = { effectAllowed: "", dropEffect: "", setData: () => undefined, getData: () => "", setDragImage: () => undefined };
const evento = (tipo: string, el: Element) => act(() => {
  const ev = new Event(tipo, { bubbles: true, cancelable: true });
  Object.defineProperty(ev, "dataTransfer", { value: datos });
  el.dispatchEvent(ev);
});
const apretar = (el: Element) => act(() => { el.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, button: 0 })); });
const soltar = (desde: Element, hasta: Element) => { evento("dragstart", desde); evento("dragover", hasta); evento("drop", hasta); };

const pregunta = (campos: Partial<BuilderNode>): BuilderNode =>
  ({ rowIndex: 3, depth: 0, kind: "question", label: "Edad", name: "edad", sectionId: "", typeInfo: { raw: "integer", base: "integer", listName: "" },
    required: false, relevant: "", constraint: "", calculation: "", choiceFilter: "", hint: "", appearance: "", ...campos }) as BuilderNode;

const montar = (nombre: string, constraint: string, escrituras: string[] = []) => act(() => root.render(
  <EditorRestriccionPiezas node={pregunta({ name: nombre, constraint })} structure={null} catalogs={[]} editorTexto={<p>texto</p>}
    onCampo={(campo, v) => { if (campo === "constraint") escrituras.push(v); }} />,
));

describe("arrastrar una pieza puesta tomándola de su cuerpo", () => {
  test("la pieza de adentro se toma sin asa y se quita soltándola en la paleta", () => {
    montar("edad_cuerpo", ". >= 18 and . <= 90");
    const dentro = q('.lienzo .pz[data-camino="regla.a"]');
    expect(dentro.querySelector(":scope > .pz__asa")).not.toBeNull();
    apretar(dentro.querySelector("span:not(.pz__asa)")!);
    expect(dentro.getAttribute("draggable")).toBe("true");
    soltar(dentro, q("[data-paleta]"));
    expect(document.querySelector('.lienzo .pz[data-camino="regla.a"]')).toBeNull();
    expect(q('[data-hueco="regla.a"]')).toBeTruthy();
  });

  test("apretar una cifra de la pieza no la vuelve arrastrable: la cifra se sigue ajustando con el puntero", () => {
    montar("edad_campo", ". >= 18 and . <= 90");
    const campo = q('.lienzo .cifra');
    apretar(campo);
    expect(q('.lienzo .pz[data-camino="regla"]').getAttribute("draggable")).toBeNull();
  });
});

describe("Exigir solo cuando", () => {
  test("recibe una condición arrastrada de la paleta", () => {
    montar("edad_cuando", ". >= 18 and . <= 90");
    soltar(q('[data-paleta] [data-pieza="llena"]'), q("[data-exigir]"));
    expect(document.querySelector("[data-exigir]")).toBeNull();
    expect(q('.lienzo .pz[data-camino="cuando"]')).toBeTruthy();
  });
});

describe("empezar a arrastrar no cambia el DOM dentro de dragstart", () => {
  test("el aviso y el estado del arrastre llegan después, no en el mismo evento", () => {
    vi.useFakeTimers();
    montar("edad_inicio", ". >= 18 and . <= 90");
    const armador = q(".armador-piezas");
    evento("dragstart", q('[data-paleta] [data-pieza="llena"]'));
    expect(armador.dataset.arrastra).toBeUndefined();
    act(() => { vi.runAllTimers(); });
    expect(armador.dataset.arrastra).toBe("bool");
    expect(q("[data-paleta] .destino").textContent).toMatch(/^Soltarlo en un espacio de condición/);
  });
});
