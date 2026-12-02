/**
 * La respuesta del papel territorial: una hoja por UMP trae cuántas UMP y páginas salieron; el LEEME de
 * impresión es de toda la campaña y no las trae. El normalizador no inventa un cero donde no hay dato.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const red = vi.hoisted(() => ({ cuerpo: {} as unknown, pedido: null as null | { url: string; body: unknown } }));

vi.mock("./core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./core")>()),
  headers: (extra?: Record<string, string>) => ({ ...(extra ?? {}) }),
  apiFetch: async (url: string, init?: RequestInit) => {
    red.pedido = { url, body: typeof init?.body === "string" ? JSON.parse(init.body) : null };
    return new Response(JSON.stringify(red.cuerpo), { status: 200, headers: { "Content-Type": "application/json" } });
  },
}));

const { apiMaterialTerritorialPapel } = await import("./materialTerritorial");

beforeEach(() => {
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  red.pedido = null;
});
afterEach(() => { vi.unstubAllGlobals(); });

describe("apiMaterialTerritorialPapel", () => {
  it("leeme: pide la pieza sin unidad ni alcance y acepta la respuesta sin umps ni páginas", async () => {
    red.cuerpo = { ok: [true], file_id: ["l1"], filename: ["UNSA_LEEME_de_impresion_01_12_26.md"], size: [412], pieza: ["leeme"],
                   modulo: ["Material de campo"], rotulo: ["LEEME de impresión"], guardado_en: [null], aviso_guardado: [null] };
    const r = await apiMaterialTerritorialPapel("territorial.principal", "leeme");
    expect(red.pedido?.body).toEqual({ id: "territorial.principal", pieza: "leeme" });
    expect(r).toMatchObject({ file_id: "l1", filename: "UNSA_LEEME_de_impresion_01_12_26.md", size: 412, rotulo: "LEEME de impresión" });
    expect(r.umps).toBeNull();
    expect(r.paginas).toBeNull();
  });

  it("ruteo: conserva las UMP y las páginas que salieron", async () => {
    red.cuerpo = { ok: true, file_id: "r1", filename: "Hoja.pdf", umps: [12], paginas: [24] };
    const r = await apiMaterialTerritorialPapel("territorial.principal", "ruteo", { alcance: "titulares" });
    expect(r).toMatchObject({ umps: 12, paginas: 24 });
  });
});
