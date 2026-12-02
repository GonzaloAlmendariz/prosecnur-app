// @vitest-environment happy-dom
/**
 * Bajo la hoja de ruteo queda sólo el criterio de elegibilidad (etapa 10): los códigos se editan en Material › Códigos
 * de resultado, adonde lleva un enlace. Guardar una columna trae un `formatos` nuevo: eso no borra el criterio a medio
 * escribir; sí se resiembra cuando cambia el guardado.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CambioDeFormatos, FormatosTerritoriales } from "../../../api/materialTerritorial";
import { CriterioDeElegibilidad, type useFormatos } from "./HojasDeCampo";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const BASE: FormatosTerritoriales = {
  codigos: [
    { codigo: "2", rotulo: "Vivienda desocupada", grupo: "no_aplicada", editable: true },
    { codigo: "8", rotulo: "Encuesta efectiva", grupo: "efectiva", editable: false },
    { codigo: "99", rotulo: "Manzana no elegible", grupo: "manzana", editable: true },
  ],
  origen_codigos: "material",
  editables: ["2", "99"],
  rotulos: { "2": "Vivienda desocupada", "99": "Manzana no elegible" },
  con_99: true,
  columna_criterio: "",
  caras_ruteo: 2,
  extras_consolidado: [],
  extras_disponibles: [{ id: "nse", rotulo: "NSE" }],
  extras_ruteo: [],
  extras_ruteo_disponibles: [{ id: "mz", rotulo: "Mz." }],
  tabla: [],
  en_uso: { "2": true, "3": true, "5": true, "99": true },
  propios: [],
  propio_min: 10,
  propio_max: 98,
  rotulo_max: 60,
  revision: 1,
};

const f = (formatos: FormatosTerritoriales): ReturnType<typeof useFormatos> => ({ formatos, error: "", guardando: false, guardar: async () => true });

let host: HTMLDivElement;
let root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

function escribir(input: HTMLInputElement, valor: string) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  act(() => {
    set?.call(input, valor);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

const criterio = () => host.querySelector<HTMLInputElement>('input[aria-label="Columna del criterio de elegibilidad"]');

const HREF = "/material-campo?modo=territorial&seccion=material&pestana=codigos";
const pintar = (fx: ReturnType<typeof useFormatos>) => act(() => root.render(<MemoryRouter><CriterioDeElegibilidad f={fx} hrefCodigos={HREF} /></MemoryRouter>));

describe("criterio de elegibilidad bajo la hoja de ruteo", () => {
  it("no edita rótulos de códigos y enlaza a Códigos de resultado", () => {
    pintar(f(BASE));
    expect(host.querySelector('input[aria-label^="Rótulo del código"]')).toBeNull();
    const enlace = [...host.querySelectorAll("a")].find((a) => a.textContent === "Editar en Códigos de resultado");
    expect(enlace?.getAttribute("href")).toBe(HREF);
  });

  it("guardar una columna no borra el criterio a medio escribir; un criterio guardado nuevo sí se muestra", () => {
    pintar(f(BASE));
    const input = criterio();
    if (input) escribir(input, "Cursa estudios sup.");
    pintar(f({ ...BASE, extras_ruteo: ["mz"], revision: 2 }));
    expect(criterio()?.value).toBe("Cursa estudios sup.");
    pintar(f({ ...BASE, columna_criterio: "Vive en el distrito", revision: 3 }));
    expect(criterio()?.value).toBe("Vive en el distrito");
  });

  it("guardar manda sólo la columna del criterio", () => {
    const guardar = vi.fn(async (_cambio: CambioDeFormatos) => true);
    pintar({ ...f(BASE), guardar });
    const input = criterio();
    if (input) escribir(input, "  Cursa estudios sup. ");
    const boton = [...host.querySelectorAll("button")].find((b) => b.textContent === "Guardar criterio");
    act(() => { boton?.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    expect(guardar).toHaveBeenCalledWith({ columna_criterio: "Cursa estudios sup." });
  });
});
