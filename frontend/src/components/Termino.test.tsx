// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { VOCABULARIO, terminoDelVocabulario } from "../lib/vocabulario";
import { Termino } from "./Termino";

let host: HTMLDivElement;
let raiz: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.body.appendChild(document.createElement("div"));
  raiz = createRoot(host);
});
afterEach(() => {
  act(() => raiz.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

it("un rótulo del vocabulario lleva subrayado y uno sin definición se dibuja tal cual", () => {
  act(() => raiz.render(<><Termino>Efectivas</Termino><Termino>Manzana</Termino></>));
  expect([...host.querySelectorAll(".pulso-termino")].map((e) => e.textContent)).toEqual(["Efectivas"]);
  expect(host.textContent).toBe("EfectivasManzana");
});

it("cada forma de un rótulo lleva a un solo término, y ninguna definición está vacía", () => {
  const entradas = VOCABULARIO.flatMap((grupo) => grupo.entradas);
  const formas = entradas.flatMap((e) => [e.termino, ...(e.formas ?? [])]);
  expect(new Set(formas).size).toBe(formas.length);
  for (const e of entradas) {
    expect(e.definicion).toMatch(/^[A-ZÁÉÍÓÚ].+\.$/);
    for (const forma of [e.termino, ...(e.formas ?? [])]) expect(terminoDelVocabulario(forma)).toBe(e);
  }
});
