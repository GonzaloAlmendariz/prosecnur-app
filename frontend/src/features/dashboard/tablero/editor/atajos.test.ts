// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";

import { accionDeTecla, escribeTexto, usaFlechas, type ContextoDeTecla, type TeclaDelLienzo } from "./atajos";

const tecla = (key: string, extra: Partial<TeclaDelLienzo> = {}): TeclaDelLienzo => ({
  key,
  shiftKey: false,
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  ...extra,
});

const ctx = (extra: Partial<ContextoDeTecla> = {}): ContextoDeTecla => ({
  enCampo: false,
  enControlConFlechas: false,
  fueraDelLienzo: false,
  conSeleccion: true,
  arrastrando: false,
  mac: true,
  ...extra,
});

describe("atajos del lienzo", () => {
  it("flechas mueven y Mayús con flechas redimensionan", () => {
    expect(accionDeTecla(tecla("ArrowRight"), ctx())).toEqual({ tipo: "mover", dx: 1, dy: 0 });
    expect(accionDeTecla(tecla("ArrowDown", { shiftKey: true }), ctx())).toEqual({ tipo: "redimensionar", dw: 0, dh: 1 });
  });

  it("Cmd Z en macOS y Ctrl Z en Windows; con Mayús rehacen", () => {
    expect(accionDeTecla(tecla("z", { metaKey: true }), ctx({ mac: true }))).toEqual({ tipo: "deshacer" });
    expect(accionDeTecla(tecla("z", { ctrlKey: true }), ctx({ mac: true }))).toBeNull();
    expect(accionDeTecla(tecla("z", { ctrlKey: true }), ctx({ mac: false }))).toEqual({ tipo: "deshacer" });
    expect(accionDeTecla(tecla("Z", { metaKey: true, shiftKey: true }), ctx())).toEqual({ tipo: "rehacer" });
    expect(accionDeTecla(tecla("y", { ctrlKey: true }), ctx({ mac: false }))).toEqual({ tipo: "rehacer" });
  });

  it("deshacer funciona sin selección; mover, borrar y duplicar la necesitan", () => {
    const sin = ctx({ conSeleccion: false });
    expect(accionDeTecla(tecla("z", { metaKey: true }), sin)).toEqual({ tipo: "deshacer" });
    expect(accionDeTecla(tecla("ArrowLeft"), sin)).toBeNull();
    expect(accionDeTecla(tecla("Delete"), sin)).toBeNull();
    expect(accionDeTecla(tecla("d", { metaKey: true }), sin)).toBeNull();
  });

  it("Supr, Retroceso, Cmd D y Esc", () => {
    expect(accionDeTecla(tecla("Delete"), ctx())).toEqual({ tipo: "borrar" });
    expect(accionDeTecla(tecla("Backspace"), ctx())).toEqual({ tipo: "borrar" });
    expect(accionDeTecla(tecla("d", { metaKey: true }), ctx())).toEqual({ tipo: "duplicar" });
    expect(accionDeTecla(tecla("Escape"), ctx())).toEqual({ tipo: "soltar" });
  });

  it("en un campo de texto el teclado es del campo, también Cmd Z", () => {
    const campo = ctx({ enCampo: true });
    expect(accionDeTecla(tecla("Backspace"), campo)).toBeNull();
    expect(accionDeTecla(tecla("z", { metaKey: true }), campo)).toBeNull();
    expect(accionDeTecla(tecla("ArrowLeft"), campo)).toBeNull();
  });

  it("en pestañas o menús las flechas son del control, pero Supr y Esc siguen", () => {
    const pestanas = ctx({ enControlConFlechas: true });
    expect(accionDeTecla(tecla("ArrowRight"), pestanas)).toBeNull();
    expect(accionDeTecla(tecla("Escape"), pestanas)).toEqual({ tipo: "soltar" });
  });

  it("con el foco fuera del lienzo solo deshacer y rehacer", () => {
    const fuera = ctx({ fueraDelLienzo: true });
    expect(accionDeTecla(tecla("Delete"), fuera)).toBeNull();
    expect(accionDeTecla(tecla("ArrowLeft"), fuera)).toBeNull();
    expect(accionDeTecla(tecla("z", { metaKey: true }), fuera)).toEqual({ tipo: "deshacer" });
  });

  it("durante un arrastre no responde nada: el teclado es del arrastre", () => {
    expect(accionDeTecla(tecla("ArrowRight"), ctx({ arrastrando: true }))).toBeNull();
    expect(accionDeTecla(tecla("z", { metaKey: true }), ctx({ arrastrando: true }))).toBeNull();
  });
});

describe("qué elementos se quedan con el teclado", () => {
  it("un input de texto escribe; un deslizador no", () => {
    const texto = document.createElement("input");
    const rango = Object.assign(document.createElement("input"), { type: "range" });
    expect(escribeTexto(texto)).toBe(true);
    expect(escribeTexto(rango)).toBe(false);
    expect(usaFlechas(rango)).toBe(true);
  });

  it("una pestaña usa las flechas", () => {
    const tab = document.createElement("button");
    tab.setAttribute("role", "tab");
    expect(usaFlechas(tab)).toBe(true);
    expect(usaFlechas(document.createElement("div"))).toBe(false);
  });
});
