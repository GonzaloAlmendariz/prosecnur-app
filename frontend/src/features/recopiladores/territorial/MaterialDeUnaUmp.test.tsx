// @vitest-environment happy-dom
/**
 * Revisión › Material de una UMP (etapa 9): las cuatro miniaturas de la UMP elegida, que desde el 09-12 son las caras
 * del PDF real (vista impresa, con encuestador y supervisores del Plan de campo), y los PDF de prueba y del lote.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { normalizarAsignacionTerritorial, normalizarUnidadesTerritoriales } from "../../../api/materialTerritorial";

const red = vi.hoisted(() => ({
  papel: vi.fn(async () => ({ file_id: "p", filename: "Hoja.pdf", umps: 1, paginas: 2 })),
  ficha: vi.fn(async () => ({ file_id: "f", filename: "Ficha.pdf", formato: "pdf" })),
  vista: vi.fn(async (p: { pieza: string; unidad: string; cara: number }) => ({ ...p, caras: 2, anchoPt: 595, altoPt: 842, imagen: "data:image/png;base64,AA==" })),
}));
vi.mock("../../../api/vistaImpresa", async (original) => ({ ...(await original<typeof import("../../../api/vistaImpresa")>()), apiVistaImpresa: red.vista }));
vi.mock("../../../api/materialTerritorial", async (original) => ({
  ...(await original<typeof import("../../../api/materialTerritorial")>()),
  apiMaterialTerritorialPapel: red.papel,
  apiMaterialTerritorialFormatos: async () => (await original<typeof import("../../../api/materialTerritorial")>()).normalizarFormatosTerritoriales({}),
  apiMaterialTerritorialCuotaHoja: async () => null,
}));
vi.mock("../../../api/hojasRuta", async (original) => ({ ...(await original<typeof import("../../../api/hojasRuta")>()), apiHojasRutaFichaUmp: red.ficha }));
vi.mock("../../hojasRuta/mapa/territorio/useGeometriaDistrito", () => ({ useGeometriaDistrito: () => ({ piezas: null, cargando: false }) }));

const { MaterialDeUnaUmp } = await import("./MaterialDeUnaUmp");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const UNIDADES = normalizarUnidadesTerritoriales({
  kind: "ump",
  units: [
    { unit_id: "m1", label: "UMP 1", role: "titular", distrito: "COMAS", ubigeo: "150110", zona: "00700", manzana: "0010", rango_inicio: 1, rango_fin: 8 },
    { unit_id: "r1", label: "R 1", role: "reemplazo", titular_id: "m1", distrito: "COMAS", ubigeo: "150110", zona: "00700", manzana: "0020" },
  ],
});
const ASIGNACION = normalizarAsignacionTerritorial({
  equipo: [{ codigo: "P1", nombre: "Ana" }],
  asignacion: [{ id_manzana: "m1", role: "titular", codigo: "P1", ambito_supervision: "150110" }],
  supervisores: { mesa: "Rosa", campo: { "150110": "Luis" } },
  ambitos_supervision: [{ clave: "150110", rotulo: "Comas", tipo: "distrito", unidades: 2 }],
});

let host: HTMLDivElement;
let root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); red.papel.mockClear(); red.ficha.mockClear(); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

const boton = (texto: string) => [...host.querySelectorAll("button")].find((b) => b.textContent?.trim() === texto);

describe("Material de una UMP", () => {
  it("dibuja la ficha (cara 1 y 2), la hoja de ruteo y la de consolidados como salen impresas", async () => {
    await act(async () => { root.render(<MemoryRouter><MaterialDeUnaUmp campaignId="territorial.principal" unidades={UNIDADES} asignacion={ASIGNACION} hrefPaquetes="/p" /></MemoryRouter>); });
    const pies = [...host.querySelectorAll(".rec-terr-miniatura-pie")].map((p) => p.textContent?.trim());
    expect(pies).toEqual(["Ficha, cara 1", "Ficha, cara 2", "Hoja de ruteo", "Hoja de consolidados"]);
    const pedidas = red.vista.mock.calls.map(([p]) => `${p.pieza}:${p.unidad}:${p.cara}`);
    expect(pedidas).toEqual(expect.arrayContaining(["ficha:m1:1", "ficha:m1:2", "ruteo:m1:1", "consolidados:m1:1"]));
    expect(host.querySelectorAll(".rec-vi-papel img")).toHaveLength(4);
  });

  it("PDF de prueba pide las tres piezas de la UMP; PDF del lote, las hojas de las titulares", async () => {
    await act(async () => { root.render(<MemoryRouter><MaterialDeUnaUmp campaignId="territorial.principal" unidades={UNIDADES} asignacion={null} hrefPaquetes="/p" /></MemoryRouter>); });
    await act(async () => { boton("PDF de prueba")?.click(); });
    expect(red.ficha).toHaveBeenCalledWith("m1", "pdf");
    expect(red.papel).toHaveBeenCalledWith("territorial.principal", "ruteo", { unidad: "m1" });
    expect(red.papel).toHaveBeenCalledWith("territorial.principal", "consolidados", { unidad: "m1" });
    red.papel.mockClear();
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    await act(async () => { boton("PDF del lote")?.click(); });
    expect(red.papel).toHaveBeenCalledWith("territorial.principal", "ruteo", { alcance: "titulares" });
    expect(red.papel).toHaveBeenCalledWith("territorial.principal", "consolidados", { alcance: "titulares" });
  });
});
