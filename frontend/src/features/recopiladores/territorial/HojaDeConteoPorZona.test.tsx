// @vitest-environment happy-dom
/**
 * Material › Hoja de conteo por zona (etapa 10): "En columnas" ofrece las dimensiones reales de la cuota, la vista
 * impresa pide la hoja con esa dimensión, y los PDF piden `dim_columnas` sólo cuando hay de dónde elegir.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { DimensionCuota } from "../../../api/cuotasDimensiones";
import { normalizarUnidadesTerritoriales, type CuotaDeCelda, type UnidadesTerritoriales, type ZonaDeCuotas } from "../../../api/materialTerritorial";

const papel = vi.hoisted(() => vi.fn(async () => ({ file_id: "f", filename: "Conteo.pdf", umps: 1, paginas: 1 })));
vi.mock("../../../api/materialTerritorial", async (original) => ({ ...(await original<typeof import("../../../api/materialTerritorial")>()), apiMaterialTerritorialPapel: papel }));
const vista = vi.hoisted(() => vi.fn(async (p: { pieza: string; unidad: string; cara: number }) => ({ ...p, caras: 2, anchoPt: 595, altoPt: 842, imagen: "data:image/png;base64,AA==" })));
vi.mock("../../../api/vistaImpresa", async (original) => ({ ...(await original<typeof import("../../../api/vistaImpresa")>()), apiVistaImpresa: vista }));

const { HojaDeConteoPorZona, rotuloDelPdfDeTodas } = await import("./HojaDeConteoPorZona");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const dim = (clave: string, etiqueta: string, niveles: [string, string][]): DimensionCuota => ({
  clave, etiqueta, tipo: "categorica", reparto: "igual", niveles: niveles.map(([codigo, e]) => ({ codigo, etiqueta: e })),
});
const SEXO = dim("sexo", "Sexo", [["h", "Hombre"], ["m", "Mujer"]]);
const EDAD = dim("edad", "Edad", [["j", "18 a 29"], ["a", "30 a 44"]]);
const q = (sexo: string, edad: string, n: number): CuotaDeCelda => ({ sexo: "", rango_id: "", rango_edad: "", n, celda: { sexo, edad }, rotulo: "" });
const zona = (id: string, nombre: string): ZonaDeCuotas => ({
  id_zona: id, nombre, ubigeo: "", tipo_unidad: "sede", sede: null, n: 18, dimensiones: [SEXO, EDAD],
  cuotas: [q("h", "j", 5), q("h", "a", 6), q("m", "j", 4), q("m", "a", 3)],
});
const UNIDADES = {
  ...normalizarUnidadesTerritoriales({ kind: "cuotas" }),
  kind: "cuotas",
  unidades_cuota: [zona("Z01", "Cercado"), zona("Z02", "Cayma")],
  fichas: [],
} as UnidadesTerritoriales;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); papel.mockClear(); vista.mockClear(); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

const boton = (texto: string) => [...host.querySelectorAll("button")].find((b) => b.textContent?.trim() === texto);

describe("Hoja de conteo por zona", () => {
  it("ofrece Sexo y Edad en columnas, pide la hoja impresa con esa dimensión y dice que la celda es exigible", async () => {
    await act(async () => root.render(<HojaDeConteoPorZona campaignId="territorial.principal" unidades={UNIDADES} asignacion={null} />));
    const opciones = [...host.querySelectorAll('[aria-labelledby="rec-terr-conteo-columnas"] [role="radio"]')].map((r) => r.textContent?.trim());
    expect(opciones).toEqual(["Sexo", "Edad"]);
    expect(vista).toHaveBeenLastCalledWith(expect.objectContaining({ pieza: "conteo", unidad: "Z01", cara: 1, dimColumnas: "sexo" }));
    expect(host.textContent).toContain("Cada celda es exigible: la zona se cierra solo cuando todas llegan a su cuota.");
    expect(boton("PDF de las 2 sedes")).toBeTruthy();
  });

  it("con Edad en columnas, el PDF de prueba y el de todas piden dim_columnas edad", async () => {
    act(() => root.render(<HojaDeConteoPorZona campaignId="territorial.principal" unidades={UNIDADES} asignacion={null} />));
    const edad = [...host.querySelectorAll<HTMLButtonElement>('[aria-labelledby="rec-terr-conteo-columnas"] [role="radio"]')].find((r) => r.textContent?.trim() === "Edad");
    await act(async () => { edad?.click(); });
    expect(vista).toHaveBeenLastCalledWith(expect.objectContaining({ pieza: "conteo", unidad: "Z01", dimColumnas: "edad" }));
    await act(async () => { boton("PDF de prueba")?.click(); });
    expect(papel).toHaveBeenLastCalledWith("territorial.principal", "conteo", { unidad: "Z01", dim_columnas: "edad" });
  });

  it("el rótulo del PDF de todas cuenta lo que imprime el backend", () => {
    expect(rotuloDelPdfDeTodas({ fichas: [], unidades_cuota: [zona("Z01", "Cercado")] })).toBe("PDF de la sede");
    expect(rotuloDelPdfDeTodas({ fichas: [], unidades_cuota: [{ ...zona("1", "a"), tipo_unidad: "zona" }, { ...zona("2", "b"), tipo_unidad: "zona" }] })).toBe("PDF de las 2 zonas");
  });
});
