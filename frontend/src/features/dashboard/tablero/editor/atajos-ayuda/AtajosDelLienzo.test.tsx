// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";
import { AtajosDelLienzo, filasDeAtajos } from "./AtajosDelLienzo";
import { accionDeTecla, type ContextoDeTecla } from "../atajos";

const base: ContextoDeTecla = { enCampo: false, enControlConFlechas: false, conSeleccion: true, fueraDelLienzo: false, arrastrando: false, mac: false };
const tecla = (key: string, extra: Partial<{ shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean }> = {}) =>
  ({ key, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, ...extra });

describe("Atajos del lienzo", () => {
  it("cada atajo que la ayuda nombra lo resuelve el teclado del lienzo (Windows)", () => {
    expect(accionDeTecla(tecla("ArrowLeft"), base)).toEqual({ tipo: "mover", dx: -1, dy: 0 });
    expect(accionDeTecla(tecla("ArrowDown", { shiftKey: true }), base)).toEqual({ tipo: "redimensionar", dw: 0, dh: 1 });
    expect(accionDeTecla(tecla("d", { ctrlKey: true }), base)).toEqual({ tipo: "duplicar" });
    expect(accionDeTecla(tecla("Delete"), base)).toEqual({ tipo: "borrar" });
    expect(accionDeTecla(tecla("Escape"), base)).toEqual({ tipo: "soltar" });
    expect(accionDeTecla(tecla("z", { ctrlKey: true }), base)).toEqual({ tipo: "deshacer" });
    expect(accionDeTecla(tecla("y", { ctrlKey: true }), base)).toEqual({ tipo: "rehacer" });
  });

  it("en macOS rotula con la tecla del sistema y Rehacer es con Mayús", () => {
    const mac = filasDeAtajos(true).flatMap((g) => g.filas);
    const win = filasDeAtajos(false).flatMap((g) => g.filas);
    expect(mac.find((f) => f.que === "Rehacer")?.teclas).toHaveLength(3);
    expect(win.find((f) => f.que === "Rehacer")?.teclas).toEqual(["Ctrl", "Y"]);
    expect(win.find((f) => f.que === "Borrar")?.teclas).toEqual(["Supr"]);
    expect(accionDeTecla(tecla("z", { metaKey: true, shiftKey: true }), { ...base, mac: true })).toEqual({ tipo: "rehacer" });
    expect(accionDeTecla(tecla("Backspace"), { ...base, mac: true })).toEqual({ tipo: "borrar" });
  });

  it("el botón abre la lista con sus tres grupos", () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const contenedor = document.createElement("div");
    document.body.appendChild(contenedor);
    const raiz = createRoot(contenedor);
    act(() => raiz.render(<AtajosDelLienzo />));
    const boton = document.querySelector<HTMLButtonElement>('button[aria-label="Atajos del lienzo"]');
    expect(boton).not.toBeNull();
    act(() => boton!.click());
    const texto = document.body.textContent ?? "";
    expect(texto).toContain("Con un bloque elegido");
    expect(texto).toContain("Selección");
    expect(texto).toContain("Cambiar el tipo de gráfico");
    act(() => raiz.unmount());
    document.body.innerHTML = "";
  });
});
