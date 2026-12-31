// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { lugarDelGlobo, resalteDe } from "./modeloRecorrido";
import { RecorridoGuiado } from "./RecorridoGuiado";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const PASOS = [
  { en: "#a", titulo: "Etapas", texto: "Texto de etapas." },
  { en: "#no-esta", titulo: "Ausente", texto: "No se ve." },
  { en: "#b", titulo: "Pestañas", texto: "Texto de pestañas." },
];

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
  document.body.innerHTML = '<p id="a">a</p><p id="b">b</p>';
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); vi.restoreAllMocks(); document.body.innerHTML = ""; });

const boton = (nombre: string) => [...document.querySelectorAll("button")].find((b) => b.textContent === nombre);

describe("recorrido guiado", () => {
  it("omite el paso cuyo elemento no está, avanza y al terminar se cierra", () => {
    const onClose = vi.fn();
    act(() => root.render(<RecorridoGuiado modulo="material-campo" pasos={PASOS} open onClose={onClose} />));
    expect(document.body.textContent).toContain("Paso 1 de 2");
    expect(boton("Anterior")).toBeUndefined();
    act(() => boton("Siguiente")!.click());
    expect(document.querySelector("h2")?.textContent).toBe("Pestañas");
    act(() => boton("Terminar")!.click());
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("al cerrar, el foco vuelve al botón que lo abrió", async () => {
    const abrir = document.body.appendChild(document.createElement("button"));
    abrir.focus();
    const pintar = (open: boolean) => act(async () => root.render(<RecorridoGuiado modulo="material-campo" pasos={PASOS} open={open} onClose={() => undefined} />));
    await pintar(true);
    expect(document.activeElement?.textContent).toBe("Siguiente");
    await pintar(false);
    await act(async () => { await new Promise((r) => setTimeout(r, 5)); });
    expect(document.activeElement).toBe(abrir);
  });

  it("el globo cabe en la ventana y no tapa lo que señala", () => {
    const ventana = { width: 1024, height: 600 };
    const globo = { width: 360, height: 170 };
    for (const r of [
      { left: 330, top: 95, width: 460, height: 42 },
      { left: 20, top: 150, width: 56, height: 440 },
      { left: 900, top: 160, width: 110, height: 28 },
      { left: 400, top: 540, width: 200, height: 40 },
    ]) {
      const f = resalteDe(r, ventana);
      const g = lugarDelGlobo(f, globo, ventana);
      expect(g.left >= 0 && g.top >= 0 && g.left + globo.width <= ventana.width && g.top + globo.height <= ventana.height).toBe(true);
      const separados = g.left >= f.left + f.width || g.left + globo.width <= f.left || g.top >= f.top + f.height || g.top + globo.height <= f.top;
      expect(separados).toBe(true);
    }
  });
});
