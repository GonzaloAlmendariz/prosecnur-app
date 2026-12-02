// @vitest-environment happy-dom
/**
 * Paquetes del territorial por UMP: junto a las hojas de ruteo y de consolidados se ofrece el LEEME de
 * impresión del paquete, que es de toda la campaña (no depende del interruptor de reemplazos) y sale en
 * el mismo contenedor del kit de entregables.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const espia = vi.hoisted(() => ({
  descargar: vi.fn(),
  papel: vi.fn<(id: string, pieza: string, opciones?: unknown) => Promise<unknown>>(),
}));

vi.mock("../../../lib/descargas", () => ({ descargarArchivo: espia.descargar }));
vi.mock("../../../api/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../api/core")>()),
  downloadUrl: (fileId: string) => `/api/files/${fileId}/download`,
}));
vi.mock("../../../api/materialTerritorial", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../api/materialTerritorial")>()),
  apiMaterialTerritorialPapel: espia.papel,
}));

const { normalizarUnidadesTerritoriales } = await import("../../../api/materialTerritorial");
const { useBandejaEntregables } = await import("../../../components/entregables/bandejaStore");
const { HojasDelPaquete } = await import("./HojasDeCampo");

const UNIDADES = normalizarUnidadesTerritoriales({
  campaign_id: "territorial.principal", fase: "field", kind: "ump",
  units: [
    { unit_id: "150101001001", role: "titular", label: "UMP 1", distrito: "LIMA" },
    { unit_id: "150101001002", role: "reemplazo", label: "UMP 2", distrito: "LIMA", titular_id: "150101001001" },
  ],
});

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  espia.descargar.mockClear();
  espia.papel.mockReset();
  useBandejaEntregables.getState().vaciar();
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
});

function boton(texto: string): HTMLButtonElement {
  const b = Array.from(host.querySelectorAll<HTMLButtonElement>("button")).find((x) => x.textContent?.trim() === texto);
  if (!b) throw new Error(`Sin botón "${texto}"`);
  return b;
}

describe("HojasDelPaquete", () => {
  it("ofrece el LEEME de impresión junto a las hojas y lo entrega por el kit, sin unidad ni alcance", async () => {
    espia.papel.mockResolvedValue({ file_id: "l1", filename: "UNSA_LEEME_de_impresion_01_12_26.md", umps: null, paginas: null });
    await act(async () => { root.render(<HojasDelPaquete campaignId="territorial.principal" unidades={UNIDADES} />); });
    const leeme = boton("LEEME de impresión");
    expect(leeme.disabled).toBe(false);
    expect(leeme.parentElement).toBe(boton("Hojas de ruteo").parentElement);
    await act(async () => { leeme.click(); });
    expect(espia.papel).toHaveBeenCalledWith("territorial.principal", "leeme");
    const bloque = host.querySelector<HTMLElement>("[data-entregable-forma='bloque']");
    expect(bloque?.dataset.entregableFase).toBe("lista");
    expect(bloque?.textContent).toContain("UNSA_LEEME_de_impresion_01_12_26.md");
    expect(espia.descargar).toHaveBeenCalledWith("/api/files/l1/download", "UNSA_LEEME_de_impresion_01_12_26.md");
  });
});
