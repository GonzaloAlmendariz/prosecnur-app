// @vitest-environment happy-dom
// X11 (3): el nombre se parte en dos tramos dentro de un flex. Un espacio en el
// borde de un tramo se colapsa al pintarse, y "Base RMS 2026 para
// procesamiento.xlsx" se leía "paraprocesamiento". El espacio del borde va como
// espacio duro, que no se colapsa.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { ArchivoEnUnaLinea, partirNombreDeArchivo } from "./ArchivoEnUnaLinea";

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const NOMBRE = "Base RMS 2026 para procesamiento.xlsx";

describe("ArchivoEnUnaLinea", () => {
  test("el corte cae en el espacio antes del final", () => {
    expect(partirNombreDeArchivo(NOMBRE)).toEqual({ inicio: "Base RMS 2026 para", final: " procesamiento.xlsx" });
  });

  test("ningún tramo empieza ni termina en un espacio que el flex colapse", () => {
    act(() => root.render(<ArchivoEnUnaLinea nombre={NOMBRE} />));
    const inicio = host.querySelector(".pulso-bases-archivo-inicio")?.textContent ?? "";
    const final = host.querySelector(".pulso-bases-archivo-final")?.textContent ?? "";
    for (const tramo of [inicio, final]) {
      expect(tramo.startsWith(" ")).toBe(false);
      expect(tramo.endsWith(" ")).toBe(false);
    }
    expect(final.startsWith(" ")).toBe(true);
    expect(`${inicio}${final}`.replace(/ /g, " ")).toBe(NOMBRE);
    expect(host.querySelector(".pulso-bases-archivo-nombre")?.getAttribute("title")).toBe(NOMBRE);
  });

  test("un espacio justo antes del separador queda al final del primer tramo y tampoco se pierde", () => {
    const nombre = "abcdefghijklmnopqrstuvwxyz0123 _456789abcd";
    expect(partirNombreDeArchivo(nombre).inicio.endsWith(" ")).toBe(true);
    act(() => root.render(<ArchivoEnUnaLinea nombre={nombre} />));
    const inicio = host.querySelector(".pulso-bases-archivo-inicio")?.textContent ?? "";
    const final = host.querySelector(".pulso-bases-archivo-final")?.textContent ?? "";
    expect(`${inicio}${final}`.replace(/ /g, " ")).toBe(nombre);
    expect(/(^ | $)/.test(inicio) || /(^ | $)/.test(final)).toBe(false);
  });

  test("un comienzo corto no lleva el ancho mínimo que dejaba un hueco (5.4 del checklist de la subida)", () => {
    act(() => root.render(<ArchivoEnUnaLinea nombre="demo_instrumento.xlsx" />));
    const inicio = host.querySelector(".pulso-bases-archivo-inicio");
    expect(inicio?.textContent).toBe("demo");
    expect(inicio?.hasAttribute("data-corto")).toBe(true);
    act(() => root.render(<ArchivoEnUnaLinea nombre={NOMBRE} />));
    expect(host.querySelector(".pulso-bases-archivo-inicio")?.hasAttribute("data-corto")).toBe(false);
  });
});
