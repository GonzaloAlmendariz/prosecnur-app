// @vitest-environment happy-dom
/**
 * Cabecera de la pestaña de una campaña: el origen de la campaña y lo que se entrega a Monitoreo van una
 * vez por sección, en su primera pestaña (decisión de Gonzalo, 09-12; auditoría M1 y M4).
 */
import { MemoryRouter } from "react-router-dom";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { CabeceraDeMaterial } from "./CabeceraDeMaterial";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

const ORIGEN = { origen: "monitoreo" as const, rotulo: "Ronda", dato: "2", detalle: "Ronda 2 del Modelo de Monitoreo" };
const ENTREGA = [{ id: "telefonica-entrega", label: "Libro de barrido sin generar", tone: "neutral" as const }];

function pintar(seccion: string, pestana: string, primera?: boolean) {
  act(() => {
    root.render(<MemoryRouter><CabeceraDeMaterial modo="telefonica" seccion={seccion} pestana={pestana} origen={ORIGEN} entrega={ENTREGA} primera={primera} /></MemoryRouter>);
  });
}

describe("CabeceraDeMaterial con origen y entrega", () => {
  it("los pinta en la primera pestaña de la sección", () => {
    pintar("preparacion", "casos");
    const grupo = host.querySelector('[role="group"][aria-label="Origen y entrega de la campaña"]');
    expect(grupo?.querySelector(".rec-entrada")?.getAttribute("aria-label")).toBe("Entra de Monitoreo: Ronda 2 del Modelo de Monitoreo");
    expect(grupo?.textContent).toContain("Libro de barrido sin generar");
  });

  it("no los repite en las demás pestañas de la sección", () => {
    pintar("preparacion", "estados");
    expect(host.querySelector("h2")?.textContent).toBeTruthy();
    expect(host.querySelector(".rec-contexto-campana")).toBeNull();
  });

  it("respeta la primera pestaña que declara el shell cuando la variante oculta la del manifiesto", () => {
    pintar("preparacion", "estados", true);
    expect(host.querySelector(".rec-contexto-campana")).not.toBeNull();
    pintar("preparacion", "casos", false);
    expect(host.querySelector(".rec-contexto-campana")).toBeNull();
  });
});
