// @vitest-environment happy-dom
/**
 * Al abrir un proyecto, la asignación puede tardar o fallar en llegar. Mientras no se leyó, Unidades no cuenta
 * "Sin encuestador" ni escribe "Sin asignar": antes decía "Sin encuestador 100" con la asignación guardada
 * (demo de Lima, 16/11/2026). Ya leída, el conteo y el rótulo vuelven.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { normalizarUnidadesTerritoriales } from "../../../api/materialTerritorial";
import { UnidadesTerritoriales } from "./UnidadesTerritoriales";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const UNIDADES = normalizarUnidadesTerritoriales({
  campaign_id: "territorial.principal", fase: "field", kind: "ump",
  units: [
    { unit_id: "150101001000050", label: "UMP 1", role: "titular", titular_id: null, distrito: "LIMA", ubigeo: "150101", zona: "00100", manzana: "0050", rango_inicio: 1, rango_fin: 8, viviendas: 104 },
    { unit_id: "150101007000080", label: "UMP 2", role: "titular", titular_id: null, distrito: "LIMA", ubigeo: "150101", zona: "00700", manzana: "0080", rango_inicio: 9, rango_fin: 16, viviendas: 67 },
  ],
});

let host: HTMLDivElement;
let root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

function pintar(encuestadorDe: ReadonlyMap<string, string> | null, estadoDeCampo?: ReadonlyMap<string, string>, lectura: "leyendo" | "lista" | "fallo" = "leyendo") {
  act(() => {
    root.render(
      <MemoryRouter>
        <UnidadesTerritoriales
          campaignId="territorial.principal" onUnidades={() => undefined}
          unidades={UNIDADES}
          sinFuente={null}
          foco={null}
          hrefDeFoco={(f) => `/f/${f}`}
          hrefDeHoja={(f) => `/h/${f}`}
          hrefDeReemplazo={(f) => `/r/${f}`}
          hrefSinFoco="/"
          encuestadorDe={encuestadorDe}
          lecturaEncuestador={encuestadorDe ? "lista" : lectura}
          estadoDeCampo={estadoDeCampo}
        />
      </MemoryRouter>,
    );
  });
  return host.textContent ?? "";
}

describe("Unidades con la asignación sin leer", () => {
  it("no cuenta sin encuestador ni escribe Sin asignar mientras no se leyó", () => {
    const texto = pintar(null);
    expect(texto).toContain("UMP 1");
    expect(texto).not.toContain("Sin asignar");
    expect(texto).not.toMatch(/Sin encuestador\s*2/);
    // T4 (09-12): la celda dice que se está leyendo, en vez de quedar en blanco.
    expect(host.querySelectorAll('[aria-label="Leyendo la asignación"]').length).toBeGreaterThan(0);
  });

  it("si la lectura falló, la celda lo dice", () => {
    const texto = pintar(null, undefined, "fallo");
    expect(texto).toContain("Sin leer");
    expect(texto).not.toContain("Sin asignar");
  });

  it("ya leída, cuenta y rotula", () => {
    const texto = pintar(new Map([["150101001000050", "Ana Ramirez (P101)"]]));
    expect(texto).toContain("Ana Ramirez (P101)");
    expect(texto).toContain("Sin asignar");
    expect(texto).toMatch(/Sin encuestador\s*1/);
  });
  it("la columna Estado en campo sale sólo si campo declaró algún estado", () => {
    expect(pintar(new Map())).not.toContain("Estado en campo");
    const texto = pintar(new Map(), new Map([["150101001000050", "Finalizada"]]));
    expect(texto).toContain("Estado en campo");
    expect(texto).toContain("Finalizada");
  });
});
