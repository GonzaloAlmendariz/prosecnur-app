// @vitest-environment happy-dom
/**
 * Material › Códigos de resultado (etapa 10): el fijo no se apaga y dice por qué; "Se usa" manda los cuatro editables
 * y "Agregar" la lista entera de propios con el código siguiente.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { normalizarFormatosTerritoriales, type CambioDeFormatos } from "../../../api/materialTerritorial";
import type { useFormatos } from "./HojasDeCampo";
import { TablaDeCodigos } from "./TablaDeCodigos";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const fila = (codigo: string, rotulo: string, tipo: string, se_usa = true) => ({ codigo, rotulo, grupo: codigo === "8" ? "efectiva" : "no_aplicada", editable: true, tipo, se_usa });
const FORMATOS = normalizarFormatosTerritoriales({
  tabla: [fila("1", "No quiso participar", "fijo"), fila("2", "Vivienda desocupada", "editable"), fila("3", "Vivienda inaccesible", "editable", false), fila("5", "No hay persona elegible", "editable"), fila("8", "Encuesta efectiva", "fijo"), fila("10", "Perro bravo", "propio"), fila("99", "Manzana no elegible", "editable", false)],
  en_uso: { "2": true, "3": false, "5": true, "99": false },
  propios: [{ codigo: "10", rotulo: "Perro bravo" }],
  propio_min: 10, propio_max: 98, rotulo_max: 60, revision: 4,
});

let host: HTMLDivElement;
let root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

function montar() {
  const guardar = vi.fn(async (_c: CambioDeFormatos) => true);
  const f: ReturnType<typeof useFormatos> = { formatos: FORMATOS, error: "", guardando: false, guardar };
  act(() => root.render(<TablaDeCodigos f={f} />));
  return guardar;
}
const interruptor = (codigo: string) => host.querySelector<HTMLButtonElement>(`button[role="switch"][aria-label="Usar código ${codigo}"]`);
const boton = (texto: string) => [...host.querySelectorAll("button")].find((b) => b.textContent?.trim() === texto);

describe("Códigos de resultado", () => {
  it("muestra Código, Resultado, Tipo y Se usa; el fijo dice \"Siempre\" con su causa, sin interruptor", () => {
    montar();
    const cabeceras = [...host.querySelectorAll("th")].map((th) => th.textContent?.trim());
    expect(cabeceras).toEqual(expect.arrayContaining(["Código", "Resultado", "Tipo", "Se usa"]));
    expect(interruptor("1")).toBeNull();
    const siempre = host.querySelector(".rec-terr-codigo-siempre");
    expect(siempre?.textContent).toBe("Siempre");
    const causa = document.getElementById(siempre?.getAttribute("aria-describedby") ?? "");
    expect(causa?.textContent).toContain("Los fijos (1 y 8) siempre se usan");
    expect(interruptor("2")?.disabled).toBe(false);
  });

  it("Se usa en un editable manda los cuatro editables con el cambio", () => {
    const guardar = montar();
    act(() => { interruptor("3")?.click(); });
    expect(guardar).toHaveBeenCalledWith({ en_uso: { "2": true, "3": true, "5": true, "99": false } });
  });

  it("apagar un propio lo quita de la lista", () => {
    const guardar = montar();
    act(() => { interruptor("10")?.click(); });
    expect(guardar).toHaveBeenCalledWith({ propios: [] });
  });

  it("Agregar manda la lista entera de propios con el código siguiente", () => {
    const guardar = montar();
    const input = host.querySelector<HTMLInputElement>('input[aria-label="Nuevo resultado"]');
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    act(() => { set?.call(input, "Casa en obra"); input?.dispatchEvent(new Event("input", { bubbles: true })); });
    act(() => { boton("Agregar")?.click(); });
    expect(guardar).toHaveBeenCalledWith({ propios: [{ codigo: "10", rotulo: "Perro bravo" }, { codigo: "11", rotulo: "Casa en obra" }] });
  });
});
