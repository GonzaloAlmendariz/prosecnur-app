// @vitest-environment happy-dom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";
import { confirmarCampoEnUso } from "./confirmarCampoEnUso";

let host: HTMLDivElement;
let root: Root;
let guardado = "";

function Campo() {
  const [texto, setTexto] = useState("");
  return <input value={texto} onChange={(e) => setTexto(e.target.value)} onBlur={() => { guardado = texto; }} />;
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  guardado = "";
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); });

it("confirma el texto del campo y devuelve el cursor a su lugar", async () => {
  act(() => root.render(<Campo />));
  const input = host.querySelector("input")!;
  input.focus();
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "Pregunta nueva");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  input.setSelectionRange(3, 3);
  expect(guardado).toBe("");
  await act(async () => { await confirmarCampoEnUso(); });
  expect(guardado).toBe("Pregunta nueva");
  expect(document.activeElement).toBe(input);
  expect(input.selectionStart).toBe(3);
});

it("un botón enfocado no se toca", async () => {
  const boton = document.createElement("button");
  host.appendChild(boton);
  boton.focus();
  await confirmarCampoEnUso();
  expect(document.activeElement).toBe(boton);
});
