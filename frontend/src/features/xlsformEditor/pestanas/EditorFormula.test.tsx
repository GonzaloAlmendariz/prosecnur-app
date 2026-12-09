// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { useState } from "react";
import { EditorFormula } from "./EditorFormula";
import { ESPERA_AL_ESCRIBIR_MS } from "../kit/formulaAlEscribir";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root; let host: HTMLDivElement;
beforeEach(() => { vi.useFakeTimers(); host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); });

function Prueba({ guardadas }: { guardadas: string[] }) {
  const [valor, setValor] = useState("${a} + 1");
  const [texto, setTexto] = useState(valor);
  return <EditorFormula valor={valor} texto={texto} onTexto={setTexto} nombres={new Set(["a", "b"])}
    onGuardar={(v) => { guardadas.push(v); setValor(v); }} />;
}
const teclear = (el: HTMLTextAreaElement, v: string) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(el, v);
  el.dispatchEvent(new Event("input", { bubbles: true }));
});

describe("la fórmula de un cálculo se guarda al escribir", () => {
  test("sin botón Guardar: tras la pausa queda en la fila", () => {
    const guardadas: string[] = [];
    act(() => root.render(<Prueba guardadas={guardadas} />));
    expect(host.textContent).not.toContain("Guardar fórmula");
    teclear(host.querySelector("textarea")!, "${a} + ${b}");
    expect(guardadas).toEqual([]);
    act(() => { vi.advanceTimersByTime(ESPERA_AL_ESCRIBIR_MS + 10); });
    expect(guardadas).toEqual(["${a} + ${b}"]);
    expect(host.textContent).toContain("Se guarda al escribir.");
  });

  test("una expresión incompleta no se aplica y dice la causa", () => {
    const guardadas: string[] = [];
    act(() => root.render(<Prueba guardadas={guardadas} />));
    teclear(host.querySelector("textarea")!, "round(${a} * 2");
    act(() => { vi.advanceTimersByTime(ESPERA_AL_ESCRIBIR_MS * 3); });
    act(() => { host.querySelector("textarea")!.dispatchEvent(new FocusEvent("blur")); });
    expect(guardadas).toEqual([]);
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Falta un paréntesis de cierre.");
    expect(host.querySelector("textarea")!.getAttribute("aria-invalid")).toBe("true");
  });
});
