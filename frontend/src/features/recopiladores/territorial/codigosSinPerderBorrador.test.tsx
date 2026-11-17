// @vitest-environment happy-dom
/**
 * Los códigos viven bajo la hoja de ruteo y comparten la lectura de formatos con las columnas del panel de la hoja.
 * Guardar una columna trae un `formatos` nuevo: eso no debe borrar un rótulo que se está escribiendo. Sí se resiembra
 * cuando cambian los rótulos guardados.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CambioDeFormatos, FormatosTerritoriales } from "../../../api/materialTerritorial";
import { CodigosDeResultado, type useFormatos } from "./HojasDeCampo";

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

const rotulo2 = () => host.querySelector<HTMLInputElement>('input[aria-label="Rótulo del código 2"]');

describe("códigos de resultado bajo la hoja de ruteo", () => {
  it("guardar una columna no borra el rótulo a medio escribir", () => {
    act(() => root.render(<CodigosDeResultado f={f(BASE)} />));
    const input = rotulo2();
    expect(input).toBeTruthy();
    if (input) escribir(input, "Casa vacía");
    expect(rotulo2()?.value).toBe("Casa vacía");
    act(() => root.render(<CodigosDeResultado f={f({ ...BASE, extras_ruteo: ["mz"], revision: 2 })} />));
    expect(rotulo2()?.value).toBe("Casa vacía");
  });

  it("si cambian los rótulos guardados, se muestran los nuevos", () => {
    act(() => root.render(<CodigosDeResultado f={f(BASE)} />));
    act(() => root.render(<CodigosDeResultado f={f({ ...BASE, rotulos: { ...BASE.rotulos, "2": "Desocupada" }, revision: 2 })} />));
    expect(rotulo2()?.value).toBe("Desocupada");
  });

  it("en cuotas, guardar no manda el criterio de elegibilidad (no se ofrece y no se toca el guardado)", () => {
    const guardar = vi.fn(async (_cambio: CambioDeFormatos) => true);
    act(() => root.render(<CodigosDeResultado f={{ ...f({ ...BASE, columna_criterio: "Cursa estudios sup." }), guardar }} enCuotas />));
    expect(host.querySelector('input[aria-label="Columna del criterio de elegibilidad"]')).toBeNull();
    const input = rotulo2();
    if (input) escribir(input, "Casa vacía");
    const boton = [...host.querySelectorAll("button")].find((b) => b.textContent === "Guardar códigos");
    act(() => { boton?.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    expect(guardar).toHaveBeenCalledTimes(1);
    expect(guardar.mock.calls[0][0]).not.toHaveProperty("columna_criterio");
  });
});
