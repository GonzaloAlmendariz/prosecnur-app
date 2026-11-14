// @vitest-environment happy-dom
/**
 * Etapa 1.3 del plan de maquetas (2026-11-13): el vacío de Propuestas mandaba a
 * Actores, pero el N de cada actor se declara en Marco.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { CalcMuestraWorkspace } from "../../../../api/calcMuestra";
import { EMPTY_WORKSPACE } from "../../workspaceDefaults";
import { PropuestaEscenarios } from "../PropuestaEscenarios";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
let ubicacion = "";
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

function Ubicacion() {
  const location = useLocation();
  ubicacion = `${location.pathname}${location.search}`;
  return null;
}

describe("PropuestaEscenarios sin actores con población", () => {
  it("manda a Marco y el botón lleva a esa sección del modo", () => {
    const workspace: CalcMuestraWorkspace = EMPTY_WORKSPACE;
    act(() => root.render(
      <MemoryRouter initialEntries={["/calc-muestra?modo=acreditacion&seccion=resultados"]}>
        <PropuestaEscenarios componentes={[]} workspace={workspace} onWorkspace={() => undefined} />
        <Ubicacion />
      </MemoryRouter>,
    ));
    const texto = host.textContent ?? "";
    expect(texto).toContain("Declara el N de al menos un actor en Marco para armar las propuestas.");
    expect(texto).not.toContain("en Actores");
    const boton = [...host.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Ir a Marco");
    expect(boton).toBeDefined();
    act(() => boton?.click());
    const destino = new URL(ubicacion, "http://x");
    expect(destino.pathname).toBe("/calc-muestra");
    expect(destino.searchParams.get("modo")).toBe("acreditacion");
    expect(destino.searchParams.get("seccion")).toBe("marco");
  });
});
