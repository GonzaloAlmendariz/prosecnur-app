// @vitest-environment happy-dom
// Origen telefónico (ADR 0155 §4): el tablero de status por clase y las tarjetas de
// operadores. Lo que vigila: quitar un operador nunca ocurre con el primer clic, y cambiar
// la clase de un estado guarda el catálogo completo en su orden.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { normalizarConfigTelefonica, type ConfigTelefonica } from "../../../api/materialTelefonica";
import { OperadoresTelefonicos } from "./OperadoresTelefonicos";
import { TableroDeStatus } from "./TableroDeStatus";

const config = (extra: Record<string, unknown> = {}): ConfigTelefonica => normalizarConfigTelefonica({
  campaign_id: "telefonica.principal",
  revision: 3,
  responsables: ["Ana Torres", "Luis Rojas", "Rosa Díaz"],
  status: [
    { codigo: "no_barrido", status: "No barrido", clase: "pendiente" },
    { codigo: "efectivo", status: "Efectivo", clase: "efectiva" },
    { codigo: "rechazo", status: "Rechazo", clase: "rechazo" },
    { codigo: "apagado", status: "Apagado", clase: "no_contacto" },
  ],
  ...extra,
});

let contenedor: HTMLDivElement;
let raiz: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  contenedor = document.createElement("div");
  document.body.appendChild(contenedor);
  raiz = createRoot(contenedor);
});

afterEach(() => {
  act(() => raiz.unmount());
  document.body.innerHTML = "";
});

const boton = (nombre: string): HTMLButtonElement => {
  const b = [...document.querySelectorAll<HTMLButtonElement>("button")].find((x) => x.getAttribute("aria-label") === nombre || x.textContent?.trim() === nombre);
  if (!b) throw new Error(`Sin botón "${nombre}"`);
  return b;
};

describe("Telefónica › Operadores", () => {
  it("el primer clic en el menú no quita a nadie; quitar es una opción aparte", async () => {
    const guardar = vi.fn(async () => true);
    await act(async () => { raiz.render(<OperadoresTelefonicos config={config()} guardando={false} guardar={guardar} />); });
    expect(contenedor.querySelectorAll(".rec-tel-op-tarjeta")).toHaveLength(3);

    await act(async () => { boton("Más acciones de Luis Rojas").click(); });
    expect(guardar).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain("Renombrar");

    await act(async () => { boton("Quitar de la lista").click(); });
    expect(guardar).toHaveBeenCalledTimes(1);
    expect(guardar).toHaveBeenCalledWith({ responsables: ["Ana Torres", "Rosa Díaz"] });
  });

  it("renombrar edita en la tarjeta y guarda la lista en el mismo orden", async () => {
    const guardar = vi.fn(async () => true);
    await act(async () => { raiz.render(<OperadoresTelefonicos config={config()} guardando={false} guardar={guardar} />); });
    await act(async () => { boton("Más acciones de Ana Torres").click(); });
    await act(async () => { boton("Renombrar").click(); });
    const input = contenedor.querySelector<HTMLInputElement>('input[aria-label="Nuevo nombre de Ana Torres"]');
    expect(input).not.toBeNull();
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setter?.call(input, "Ana Torres V.");
      input?.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => { boton("Guardar").click(); });
    expect(guardar).toHaveBeenCalledWith({ responsables: ["Ana Torres V.", "Luis Rojas", "Rosa Díaz"] });
  });

  it("sin operadores, el vacío dice qué pasa con la columna Responsable", async () => {
    await act(async () => { raiz.render(<OperadoresTelefonicos config={config({ responsables: [] })} guardando={false} guardar={vi.fn(async () => true)} />); });
    expect(contenedor.textContent).toContain("Sin operadores: la columna Responsable del libro queda libre.");
  });
});

describe("Telefónica › Estados del barrido", () => {
  it("pinta las cinco clases con su conteo y el número de orden de cada estado", async () => {
    await act(async () => { raiz.render(<TableroDeStatus config={config()} guardando={false} error="" guardar={vi.fn(async () => true)} />); });
    const columnas = [...contenedor.querySelectorAll<HTMLElement>(".rec-tel-st-columna")];
    expect(columnas.map((c) => c.dataset.clase)).toEqual(["efectiva", "pendiente", "no_contacto", "rechazo", "invalido"]);
    expect(columnas.map((c) => c.querySelector("h4")?.textContent)).toEqual(["Efectiva", "Pendiente", "No contacto", "Rechazo", "Inválido"]);
    expect(columnas.map((c) => c.querySelector(".rec-tel-st-cuenta")?.textContent)).toEqual(["1", "1", "1", "1", "0"]);
    expect(columnas[3].textContent).toContain("3Rechazo");
    expect(columnas[4].textContent).toContain("Sin estados. Se sueltan aquí");
    expect(contenedor.querySelector('[data-qa-geometry-group="material-campo/telefonica/status"]')?.getAttribute("data-qa-geometry-contract")).toBe("equal");
  });

  it("con un clic se abre la clase del status; el asa es el control del arrastre", async () => {
    await act(async () => { raiz.render(<TableroDeStatus config={config()} guardando={false} error="" guardar={vi.fn(async () => true)} />); });
    expect(boton("Mover Apagado a otra clase").getAttribute("aria-roledescription")).toBeTruthy();
    await act(async () => { boton("4. Apagado, editar clase y definición").click(); });
    expect(contenedor.querySelector('[aria-label="Clase de Apagado"]')).not.toBeNull();
  });
});
