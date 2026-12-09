import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { MonitoreoState, MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { CORTE_REGIONES } from "../avance/fixtures/corteDeCuotasDeclaradas";
import { CuotasTab } from "./CuotasTab";
import { MetasTab } from "./MetasTab";

const pintar = (nodo: ReactNode, ruta: string) => renderToStaticMarkup(<MemoryRouter initialEntries={[ruta]}>{nodo}</MemoryRouter>);

const AVANCE = { cuotas: CORTE_REGIONES } as unknown as MonitoreoTerritorialDashboard;
const RUTA_SIN_MUESTRA = {} as unknown as MonitoreoTerritorialDashboard;

// N29 de la auditoría estética. Rojo antes: en un envío por cuotas declaradas, Modelo decía "Sin muestra de Hojas
// de ruta" y "Sin cuota territorial configurada" aunque Avance mostraba la meta y las celdas del mismo corte.
describe("Modelo con cuotas declaradas", () => {
  it("Cuotas muestra las dimensiones y la meta de cada celda, sin hablar de UMP", () => {
    const html = pintar(<CuotasTab reports={RUTA_SIN_MUESTRA} state={{} as MonitoreoState} avance={AVANCE} />, "/monitoreo?modo=territorial&seccion=modelo&pestana=cuotas");
    expect(html).not.toContain("Sin cuota territorial configurada");
    expect(html).toContain("Dimensiones de cuota");
    expect(html).toContain("Meta por celda");
    expect(html).not.toMatch(/UMP/);
  });

  it("Metas y muestra dice la meta por sede o zona en lugar de pedir una muestra de manzanas", () => {
    const html = pintar(<MetasTab reports={RUTA_SIN_MUESTRA} avance={AVANCE} state={null} phase="field" />, "/monitoreo?modo=territorial&seccion=modelo&pestana=metas");
    expect(html).not.toContain("Sin muestra de Hojas de ruta");
    expect(html).toContain("Meta por sede o zona");
    expect(html).toContain("Sede,");
    expect(html).not.toMatch(/UMP/);
  });
});
