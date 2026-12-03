// @vitest-environment happy-dom
/** Entrega › Plan de campo (etapa 9): el supervisor de mesa y el de campo por distrito se guardan con un solo PUT. */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { normalizarAsignacionTerritorial, type SupervisoresTerritoriales } from "../../../api/materialTerritorial";
import { SupervisoresDelPlan } from "./SupervisoresDelPlan";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DATOS = normalizarAsignacionTerritorial({
  equipo: [], asignacion: [], asignacion_revision: 2,
  supervisores: { mesa: "", campo: {} },
  ambitos_supervision: [
    { clave: "150132", rotulo: "San Juan de Lurigancho", tipo: "distrito", unidades: 6 },
    { clave: "150110", rotulo: "Comas", tipo: "distrito", unidades: 4 },
  ],
});

let host: HTMLDivElement;
let root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

function escribir(input: HTMLInputElement | null, valor: string) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  act(() => { set?.call(input, valor); input?.dispatchEvent(new Event("input", { bubbles: true })); });
}

describe("Supervisores", () => {
  it("guarda el de mesa y el de campo de cada distrito con su clave", () => {
    const guardar = vi.fn(async (_s: SupervisoresTerritoriales) => true);
    act(() => root.render(<SupervisoresDelPlan datos={DATOS} error="" guardando={false} errorAlGuardar="" guardar={guardar} />));
    expect(host.textContent).toContain("Supervisor de mesa");
    expect([...host.querySelectorAll("th")].map((th) => th.textContent?.trim())).toEqual(expect.arrayContaining(["Distrito", "UMP y reemplazos", "Supervisor de campo"]));
    const boton = [...host.querySelectorAll("button")].find((b) => b.textContent === "Guardar supervisores");
    expect(boton?.disabled).toBe(true);
    escribir(host.querySelector<HTMLInputElement>('input[placeholder="Nombre"]'), "Ana Torres");
    escribir(host.querySelector<HTMLInputElement>('input[aria-label="Supervisor de campo de Comas"]'), " Luis Pérez ");
    act(() => { boton?.click(); });
    expect(guardar).toHaveBeenCalledWith({ mesa: "Ana Torres", campo: { "150110": "Luis Pérez" } });
  });

  it("con la muestra cambiada no deja guardar y dice por qué", () => {
    act(() => root.render(<SupervisoresDelPlan datos={{ ...DATOS, stale: true }} error="" guardando={false} errorAlGuardar="" guardar={async () => true} />));
    expect(host.textContent).toContain("reenvíala antes de asignar supervisores");
    expect([...host.querySelectorAll("button")].some((b) => b.textContent === "Guardar supervisores")).toBe(false);
  });
});
