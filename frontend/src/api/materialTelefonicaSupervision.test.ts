// @vitest-environment happy-dom
// La supervisión de la campaña telefónica contra el contrato (ADR 0155 §2): normalización defensiva de lo que
// serializa R, un backend sin las rutas o sin respuesta deja la lectura vacía con su causa, y el PUT lleva la
// revisión leída.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  apiTelefonicaSupervision,
  apiTelefonicaSupervisionCasos,
  apiTelefonicaSupervisionGuardar,
  estadoDeCorteDesde,
  normalizarCasosDelCorte,
  normalizarSupervisionTelefonica,
  SIN_RESPUESTA_DEL_BACKEND,
  SIN_RUTA_DE_CASOS,
  SIN_RUTA_DE_SUPERVISION,
} from "./materialTelefonicaSupervision";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const almacen = new Map<string, string>();
beforeEach(() => {
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => almacen.get(k) ?? null,
    setItem: (k: string, v: string) => { almacen.set(k, v); },
    removeItem: (k: string) => { almacen.delete(k); },
  });
});
afterEach(() => { vi.unstubAllGlobals(); });

describe("normalización", () => {
  it("acepta escalares de R como vector de uno, lista vacía como {} y descarta cortes sin fechas", () => {
    // La forma que devuelve el backend de la etapa 6 (router_telefonica_supervision.R).
    const r = normalizarSupervisionTelefonica({
      ok: true,
      campaign_id: "telefonica.principal",
      revision: [3],
      hoy: "2026-12-01",
      cortes: [
        {
          id: ["corte-2026-11-26"], nombre: "Corte II", fechas: "del 26-11 al 28-11", desde: ["2026-11-26"], hasta: "2026-11-28",
          creado_en: "2026-11-20T10:00:00", estado: "lista", estado_texto: "Lista para generar", casos: [31],
          por_motivo: { sorteo: 25, sospecha: [4], marcado: 2 }, lote_id: "ronda-2", generada: null,
        },
        { id: "corte-2026-11-30", nombre: "Corte III", desde: "2026-11-30", hasta: "2026-12-02", estado: "esperando_monitoreo", estado_texto: null, casos: null, por_motivo: null, generada: { file_id: "f-9", en: "2026-12-03" } },
        { id: "malo", desde: "26/11", hasta: "2026-11-28" },
      ],
      libro: ["dentro"],
      formulario: "https://f",
      encuesta: null,
      spreadsheet_id: null,
      estados: { esperando_monitoreo: "Esperando la selección de Monitoreo" },
      avisos: ["El Corte III terminó y Monitoreo aún no elige sus casos."],
    });
    expect(r).toEqual({
      cortes: [
        {
          id: "corte-2026-11-26", nombre: "Corte II", desde: "2026-11-26", hasta: "2026-11-28", estado: "lista", estado_texto: "Lista para generar", casos: 31,
          por_motivo: { sorteo: 25, sospecha: 4, marcado: 2 }, generada: null, origen: "material", lote_id: "ronda-2",
        },
        {
          id: "corte-2026-11-30", nombre: "Corte III", desde: "2026-11-30", hasta: "2026-12-02", estado: "esperando", estado_texto: "Esperando la selección de Monitoreo", casos: null,
          por_motivo: null, generada: { archivo: "f-9", en: "2026-12-03", tipo: "", url: "" }, origen: "material", lote_id: "",
        },
      ],
      libro: "dentro", formulario: "https://f", encuesta: "", revision: 3, hoy: "2026-12-01",
      avisos: ["El Corte III terminó y Monitoreo aún no elige sus casos."], causa: null,
    });
  });

  it("la base en un Sheets trae su enlace (etapa 7); la de Excel no", () => {
    const r = normalizarSupervisionTelefonica({ cortes: [
      { desde: "2026-11-23", hasta: "2026-11-25", generada: { tipo: ["sheets"], spreadsheet_id: ["sup-1"], pestana: "Corte I", en: "2026-11-26" } },
      { desde: "2026-11-26", hasta: "2026-11-28", generada: { tipo: "excel", file_id: "f-1", en: "2026-11-29" } },
    ] });
    expect(r.cortes.map((k) => k.generada)).toEqual([
      { archivo: "sup-1", en: "2026-11-26", tipo: "sheets", url: "https://docs.google.com/spreadsheets/d/sup-1/edit" },
      { archivo: "f-1", en: "2026-11-29", tipo: "excel", url: "" },
    ]);
  });

  it("un corte suelto (lista de uno) se lee como lista; sin casos ni motivos quedan nulos", () => {
    const r = normalizarSupervisionTelefonica({ cortes: { desde: "2026-12-03", hasta: "2026-12-05", casos: null } });
    expect(r.cortes).toEqual([{ id: "corte-2026-12-03", nombre: "", desde: "2026-12-03", hasta: "2026-12-05", estado: null, estado_texto: "", casos: null, por_motivo: null, generada: null, origen: "material", lote_id: "" }]);
    expect(r.libro).toBe("aparte");
  });

  it("el estado se reconoce como código o como rótulo", () => {
    expect(["proximo", "Próximo", "en_curso", "Encuestas en curso", "esperando_monitoreo", "Esperando la selección de Monitoreo", "lista", "generada", "Subida a Drive", "otro"].map(estadoDeCorteDesde))
      .toEqual(["proximo", "proximo", "en_curso", "en_curso", "esperando", "esperando", "lista", "generada", "subida", null]);
  });

  it("los casos llegan con su motivo; uno sin llave se descarta", () => {
    expect(normalizarCasosDelCorte({ casos: [
      { llave: "U-0188", responsable: "Operador 7", fecha: "2026-11-27", motivo: "sospecha", detalle: "entrevista de 4 min" },
      { llave: "", motivo: "sorteo" },
    ] })).toEqual({ casos: [{ llave: "U-0188", responsable: "Operador 7", fecha: "2026-11-27", motivo: "sospecha", detalle: "entrevista de 4 min", supervisar: true }], causa: null });
  });
});

describe("un backend sin las rutas o sin respuesta", () => {
  it("404 de plumber: la lectura vuelve vacía con su causa", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "404 - Resource Not Found" }), { status: 404 })));
    const r = await apiTelefonicaSupervision("telefonica.principal");
    expect(r.cortes).toEqual([]);
    expect(r.causa).toBe(SIN_RUTA_DE_SUPERVISION);
    expect((await apiTelefonicaSupervisionCasos("telefonica.principal", "corte-2026-11-26")).causa).toBe(SIN_RUTA_DE_CASOS);
  });

  it("sin respuesta: vacía con su causa", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    expect((await apiTelefonicaSupervision("telefonica.principal")).causa).toBe(SIN_RESPUESTA_DEL_BACKEND);
  });

  it("un error de dominio no se esconde", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ error: { code: "E_COLLECTION_CAMPAIGN_NOT_FOUND", message: "La campaña no existe en este proyecto." } }, 404)));
    await expect(apiTelefonicaSupervision("telefonica.x")).rejects.toThrow("La campaña no existe en este proyecto.");
  });
});

describe("guardar", () => {
  it("el PUT lleva la campaña, la revisión leída y la lista entera de cortes con sus fechas", async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => json({ cortes: [], revision: 4 }));
    vi.stubGlobal("fetch", fetchMock);
    await apiTelefonicaSupervisionGuardar("telefonica.principal", { cortes: [{ desde: "2026-12-03", hasta: "2026-12-05" }] }, 3);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("/api/recopiladores/campaigns/telefonica/supervision");
    expect(init?.method).toBe("PUT");
    expect(JSON.parse(String(init?.body))).toEqual({
      id: "telefonica.principal", expected_revision: 3, cortes: [{ desde: "2026-12-03", hasta: "2026-12-05" }],
    });
  });
});
