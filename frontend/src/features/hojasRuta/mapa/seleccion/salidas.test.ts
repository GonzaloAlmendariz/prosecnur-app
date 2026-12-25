import { describe, expect, it } from "vitest";
import type { HojasRutaWorkspaceOutputs } from "../../../../api/hojasRuta";
import { listoParaEntregar, pasosDeEntrega, pesoLegible } from "./salidas";

describe("salidas de la selección", () => {
  it("la entrega espera territorio, población, cuotas y manzanas", () => {
    const vacia = pasosDeEntrega(0, null);
    expect(vacia.map((p) => p.ok)).toEqual([false, false, false, false]);
    expect(listoParaEntregar(vacia)).toBe(false);
    const llena = pasosDeEntrega(2, { population: { ok: true }, quota: { ok: true }, sample: { ok: true, n_blocks: 3 } } as unknown as HojasRutaWorkspaceOutputs);
    expect(listoParaEntregar(llena)).toBe(true);
    expect(llena[3].detalle).toBe("3 titulares");
    // Un sorteo trae sus cuotas en sample.quota aunque outputs.quota esté vacío.
    const soloSorteo = pasosDeEntrega(2, { population: { ok: true }, quota: null, sample: { ok: true, n_blocks: 3, quota: { ok: true } } } as unknown as HojasRutaWorkspaceOutputs);
    expect(listoParaEntregar(soloSorteo)).toBe(true);
  });

  it("rotula pesos", () => {
    expect(pesoLegible(0)).toBe("");
    expect(pesoLegible(2048)).toBe("2 KB");
    expect(pesoLegible(3 * 1024 * 1024)).toBe("3 MB");
  });
});


describe("conteosPorDistrito", () => {
  it("cuenta fichas y hojas por zona de cada distrito, y suma lo mismo que el total", async () => {
    const { conteosPorDistrito, conteosDelPaquete } = await import("./salidas");
    const b = (ubigeo: string, zona: string) => ({ ubigeo, distrito: ubigeo === "1" ? "ATE" : "LIMA", zona } as unknown as import("../../../../api/hojasRuta").SelectedBlock);
    const t = [b("1", "a"), b("1", "b"), b("2", "a")];
    const r = [b("1", "c"), b("2", "a")];
    const d = conteosPorDistrito(t, r);
    expect(d).toEqual([{ ubigeo: "1", distrito: "ATE", titulares: 2, reemplazos: 1, zonas: 3 }, { ubigeo: "2", distrito: "LIMA", titulares: 1, reemplazos: 1, zonas: 1 }]);
    expect(d.reduce((a, x) => a + x.zonas, 0)).toBe(conteosDelPaquete(t, r).zonas);
  });
});
