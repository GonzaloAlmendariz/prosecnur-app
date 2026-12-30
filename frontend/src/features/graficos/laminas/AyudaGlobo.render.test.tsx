// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { AyudaGlobo } from "./AyudaGlobo";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let caja: HTMLDivElement, raiz: Root;
beforeEach(() => {
  caja = document.body.appendChild(document.createElement("div")); raiz = createRoot(caja);
  act(() => raiz.render(<AyudaGlobo rotulo="Brecha entre grupos" detalle="Responde en qué se diferencian." />));
});
afterEach(() => { act(() => raiz.unmount()); caja.remove(); });

describe("Globo de ayuda", () => {
  it("abierto, Escape cierra solo el globo; cerrado, Escape sigue su camino", () => {
    const boton = caja.querySelector("button")!;
    const escape = () => { const e = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }); act(() => { boton.dispatchEvent(e); }); return e; };
    act(() => boton.click());
    expect(boton.getAttribute("aria-expanded")).toBe("true");
    expect(escape().defaultPrevented).toBe(true);
    expect(boton.getAttribute("aria-expanded")).toBe("false");
    expect(escape().defaultPrevented).toBe(false);
  });

  it("en el encabezado del gráfico va fuera del nombre, que recorta a dos líneas", () => {
    const fuente = readFileSync("src/features/graficos/laminas/InspectorLamina.tsx", "utf8");
    for (const [, dentro] of fuente.matchAll(/<strong>([\s\S]*?)<\/strong>/g)) expect(dentro).not.toContain("AyudaGlobo");
  });
});
