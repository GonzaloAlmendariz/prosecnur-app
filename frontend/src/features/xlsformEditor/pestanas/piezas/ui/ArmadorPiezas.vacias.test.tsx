// @vitest-environment happy-dom
// Las piezas entran vacías y el analista arma cada parte (Gonzalo, 2026-12-04): "pongo la condición, defino que el
// valor es la respuesta, pongo que es mayor que, y luego arrastro la circunferencia de un número y lo pongo allí. Eso
// está vacío hasta que yo no haga eso, no hay ni siquiera un cero". Se monta la pestaña Restricciones con el modelo
// real y se recorre ese camino a mano, por arrastre: la fila se escribe solo cuando la última cifra está tecleada.
// Cada prueba usa otra pregunta: la pestaña guarda lo armado a medias por pregunta y lo retoma al volver.
import { act, useState as useEstado } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { BuilderNode } from "../../../types";
import { EditorRestriccionPiezas } from "../EditorPiezas";
import { modelo } from "../modelo";
import { ctxR } from "../modelo/pruebas/contexto";
import type { ContextoArmador, Restriccion } from "../tipos";
import { ArmadorPiezas } from "./ArmadorPiezas";
import { AVISO_ORDEN_TEXTO_LARGO } from "./operaciones";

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
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
});

const q = <E extends Element = HTMLElement>(sel: string): E => {
  const el = document.querySelector<E>(sel);
  if (!el) throw new Error(`No está: ${sel}`);
  return el;
};
const clic = (el: Element) => act(() => { (el as HTMLElement).click(); });
const datos = { effectAllowed: "", dropEffect: "", setData: () => undefined, getData: () => "", setDragImage: () => undefined };
const evento = (tipo: string, el: Element) => act(() => {
  const ev = new Event(tipo, { bubbles: true, cancelable: true });
  Object.defineProperty(ev, "dataTransfer", { value: datos });
  el.dispatchEvent(ev);
});
const soltar = (desde: Element, hasta: Element) => { evento("dragstart", desde); evento("dragover", hasta); evento("drop", hasta); };
const ficha = (k: string) => q(`[data-paleta] [data-pieza="${k}"]`);
const aviso = () => Array.from(document.querySelectorAll<HTMLButtonElement>("button.chip--aviso")).map((b) => b.textContent ?? "");
const regla = () => q('.lienzo [data-camino="regla"]');

const pregunta = (campos: Partial<BuilderNode>): BuilderNode =>
  ({ rowIndex: 3, depth: 0, kind: "question", label: "Edad", name: "edad", sectionId: "", typeInfo: { raw: "integer", base: "integer", listName: "" },
    required: false, relevant: "", constraint: "", calculation: "", choiceFilter: "", hint: "", appearance: "", ...campos }) as BuilderNode;

describe("una condición entra vacía y se arma pieza por pieza", () => {
  test("es mayor que: dos huecos y el operador por elegir; la fila se escribe recién al teclear la cifra", () => {
    const escrituras: string[] = [];
    act(() => root.render(
      <EditorRestriccionPiezas node={pregunta({ name: "edad_mayor" })} structure={null} catalogs={[]} editorTexto={<p>texto</p>}
        onCampo={(campo, v) => { if (campo === "constraint") escrituras.push(v); }} />,
    ));

    // 1. La condición, arrastrada al lienzo vacío: sin sujeto, sin operador y sin cifra.
    soltar(ficha("cmp"), q('[data-hueco="regla"]'));
    expect(q('[data-hueco="regla.a"]')).toBeTruthy();
    expect(q('[data-hueco="regla.b"]')).toBeTruthy();
    expect(q('[data-dd="regla.op"]').getAttribute("aria-label")).toBe("Comparación: Elegir");
    expect(regla().querySelector(".cifra, [data-cifra]")).toBeNull();
    expect(regla().textContent).not.toMatch(/\d/);
    expect(aviso()).toEqual(["Faltan 3 por completar, ir al primero"]);
    expect(escrituras).toEqual([]);

    // 2. "La respuesta" al sujeto.
    soltar(ficha("resp"), q('[data-hueco="regla.a"]'));
    expect(document.querySelector('[data-hueco="regla.a"]')).toBeNull();
    expect(aviso()).toEqual(["Faltan 2 por completar, ir al primero"]);

    // 3. "Es mayor que".
    clic(q('[data-dd="regla.op"]'));
    clic(Array.from(document.querySelectorAll('[role="option"]')).find((o) => o.textContent?.startsWith("es mayor que"))!);
    expect(aviso()).toEqual(["Falta 1 por completar, ir al primero"]);

    // 4. Un número al otro lado: el campo entra vacío, sin 0, y la regla sigue a medias.
    soltar(ficha("num"), q('[data-hueco="regla.b"]'));
    const campo = q<HTMLInputElement>('input[data-cifra="regla.b.v"]');
    expect(campo.value).toBe("");
    expect(campo.getAttribute("aria-label")).toBe("Número");
    expect(aviso()).toEqual(["Falta 1 por completar, ir al primero"]);
    expect(escrituras).toEqual([]);
    expect(q(".editor-piezas__codigo code").textContent).toBe(". > …");

    // "Ir al primero" lleva al campo vacío.
    clic(q("button.chip--aviso"));
    expect(document.activeElement).toBe(q('input[data-cifra="regla.b.v"]'));

    // 5. Teclear la cifra: ahora sí se escribe la fila.
    act(() => {
      const el = q<HTMLInputElement>('input[data-cifra="regla.b.v"]');
      el.value = "5";
      el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    expect(escrituras).toEqual([". > 5"]);
    expect(aviso()).toEqual([]);
    expect(q('[data-cifra="regla.b.v"]').getAttribute("role")).toBe("spinbutton");
    expect(q('[data-cifra="regla.b.v"]').textContent).toBe("5");
    expect(document.activeElement).toBe(q('[data-cifra="regla.b.v"]'));
  });

  test("un campo de cifra vacío que se deja en blanco no escribe 0 ni NaN", () => {
    const escrituras: string[] = [];
    act(() => root.render(
      <EditorRestriccionPiezas node={pregunta({ name: "edad_menor" })} structure={null} catalogs={[]} editorTexto={<p>texto</p>}
        onCampo={(campo, v) => { if (campo === "constraint") escrituras.push(v); }} />,
    ));
    soltar(ficha("cmp"), q('[data-hueco="regla"]'));
    soltar(ficha("resp"), q('[data-hueco="regla.a"]'));
    clic(q('[data-dd="regla.op"]'));
    clic(Array.from(document.querySelectorAll('[role="option"]')).find((o) => o.textContent?.startsWith("es menor que"))!);
    soltar(ficha("num"), q('[data-hueco="regla.b"]'));
    for (const texto of ["", "  ", "abc"]) {
      act(() => {
        const el = q<HTMLInputElement>('input[data-cifra="regla.b.v"]');
        el.value = texto;
        el.dispatchEvent(new FocusEvent("blur"));
        el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
      });
    }
    expect(escrituras).toEqual([]);
    expect(q<HTMLInputElement>('input[data-cifra="regla.b.v"]').value).toBe("");
    expect(aviso()).toEqual(["Falta 1 por completar, ir al primero"]);
  });
});

describe("las cantidades de opciones entran sin cifra", () => {
  test("como máximo: ningún punto lleno, cuenta como por completar y un clic en un punto la completa", () => {
    const ctx: ContextoArmador = ctxR("servicios");
    let ultimo: Restriccion | null = null;
    function Arnes() {
      const [v, setV] = useEstado<Restriccion>({ regla: null, cuando: null });
      return <ArmadorPiezas modelo={modelo} ctx={ctx} modo="restriccion" valor={v} onCambio={(x) => { ultimo = x; setV(x); }} />;
    }
    act(() => root.render(<Arnes />));
    soltar(ficha("max"), q('[data-hueco="regla"]'));
    expect(ultimo).toEqual({ regla: { k: "max" }, cuando: null });
    expect(document.querySelectorAll(".punto.lleno")).toHaveLength(0);
    expect(document.querySelectorAll('.punto[aria-checked="true"]')).toHaveLength(0);
    expect(aviso()).toEqual(["Falta 1 por completar, ir al primero"]);
    clic(q("button.chip--aviso"));
    expect(document.activeElement).toBe(q('[data-cifra="regla.n"]'));
    clic(q('.punto[aria-label="2 opciones"]'));
    expect(ultimo).toEqual({ regla: { k: "max", n: 2 }, cuando: null });
    expect(aviso()).toEqual([]);
  });
});

describe("la respuesta de un texto en una comparación de orden vacía", () => {
  test("arrastrada al sujeto de está entre recibe el aviso de cuántos caracteres tiene", () => {
    const ctx = ctxR("afiliacion");
    let ultimo: Restriccion | null = null;
    function Arnes() {
      const [v, setV] = useEstado<Restriccion>({ regla: null, cuando: null });
      return <ArmadorPiezas modelo={modelo} ctx={ctx} modo="restriccion" valor={v} onCambio={(x) => { ultimo = x; setV(x); }} />;
    }
    act(() => root.render(<Arnes />));
    soltar(ficha("entre"), q('[data-hueco="regla"]'));
    expect(ultimo).toEqual({ regla: { k: "entre", a: null, lo: null, hi: null }, cuando: null });
    soltar(ficha("resp"), q('[data-hueco="regla.a"]'));
    expect(ultimo).toEqual({ regla: { k: "entre", a: null, lo: null, hi: null }, cuando: null });
    expect(q(".destino").textContent).toBe(AVISO_ORDEN_TEXTO_LARGO);
  });
});
