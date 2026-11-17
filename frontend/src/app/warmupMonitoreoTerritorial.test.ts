// @vitest-environment happy-dom
import { beforeEach, describe, expect, test, vi } from "vitest";

const apiMonitoreoState = vi.fn();
const apiMonitoreoTerritorialPhase = vi.fn();
const apiMonitoreoTerritorialPrewarm = vi.fn();
const apiMonitoreoTerritorialMapPrepare = vi.fn();
const apiMonitoreoTerritorialMap = vi.fn();
vi.mock("../api/client", () => ({
  apiMonitoreoState: (...args: unknown[]) => apiMonitoreoState(...args),
  apiMonitoreoTerritorialPhase: (...args: unknown[]) => apiMonitoreoTerritorialPhase(...args),
  apiMonitoreoTerritorialPrewarm: (...args: unknown[]) => apiMonitoreoTerritorialPrewarm(...args),
  apiMonitoreoTerritorialMapPrepare: (...args: unknown[]) => apiMonitoreoTerritorialMapPrepare(...args),
  apiMonitoreoTerritorialMap: (...args: unknown[]) => apiMonitoreoTerritorialMap(...args),
  apiJobStatus: async () => ({ status: "done" }),
}));
vi.mock("../features/monitoreo/profiles/registry", () => ({
  preloadMonitoreoFamily: async () => ({
    chunk: "monitoreo-territorial",
    warmupScopes: ["source", "route_summary", "validation_summary", "advance_summary", "queries_summary"],
  }),
}));
vi.mock("../features/monitoreo/core/reportScopeCache", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../features/monitoreo/core/reportScopeCache")>()),
  monitoreoScopeCache: { putTerritorialState: vi.fn() },
}));

import {
  markBackendMonitoreoWarmupReady,
  scopesTerritorialesDelArranque,
  seccionTerritorialDeAterrizaje,
  WARMUP_MODULES,
} from "./warmupRegistry";

const ESTADO_LIVIANO = {
  monitoreo_profile: { family: "territorial" },
  active_route_phase: "field",
  config: { territorial: { active_route_phase: "field", phase_sources: { field: { source_id: "kobo-campo" } } } },
};

// Con el backend ya precalentado, el arranque pedía los cinco scopes
// territoriales en serie al Plumber de un hilo antes de soltar el BootGate
// (13 s en el demo de Lima, 36 s en el nacional). Fija que pide sólo el de la
// vista de aterrizaje y que no reescribe la fase cuando ya es la misma.
describe("warm start de Monitoreo territorial", () => {
  const cargar = () => WARMUP_MODULES.find((m) => m.id === "monitoreo_datos")!.load();

  beforeEach(() => {
    for (const fn of [apiMonitoreoState, apiMonitoreoTerritorialPhase, apiMonitoreoTerritorialPrewarm, apiMonitoreoTerritorialMapPrepare, apiMonitoreoTerritorialMap]) {
      fn.mockReset();
    }
    apiMonitoreoState.mockImplementation(async (opts: { includeReports?: boolean }) => (opts.includeReports ? null : ESTADO_LIVIANO));
    markBackendMonitoreoWarmupReady(false);
  });

  test("con el backend listo pide una sola vez el estado con reportes, el de Avance", async () => {
    markBackendMonitoreoWarmupReady(true);
    window.history.replaceState(null, "", "/");
    const resultado = await cargar();
    const conReportes = apiMonitoreoState.mock.calls.filter(([opts]) => opts.includeReports);
    expect(conReportes).toHaveLength(1);
    expect(conReportes[0][0]).toMatchObject({ includeReports: true, reportScope: "advance_summary" });
    expect(apiMonitoreoTerritorialPrewarm).not.toHaveBeenCalled();
    expect(apiMonitoreoTerritorialMapPrepare).not.toHaveBeenCalled();
    expect(apiMonitoreoTerritorialPhase).not.toHaveBeenCalled();
    expect(resultado).toMatchObject({ family: "territorial", scopes: ["advance_summary"] });
  });

  test("con el backend listo y aterrizando en Calidad pide sólo su scope", async () => {
    markBackendMonitoreoWarmupReady(true);
    window.history.replaceState(null, "", "/monitoreo?modo=territorial&seccion=calidad");
    await cargar();
    const conReportes = apiMonitoreoState.mock.calls.filter(([opts]) => opts.includeReports);
    expect(conReportes.map(([opts]) => opts.reportScope)).toEqual(["validation_summary"]);
  });

  test("sin precalentar en el backend conserva los cinco scopes", async () => {
    window.history.replaceState(null, "", "/");
    apiMonitoreoTerritorialPrewarm.mockResolvedValue(null);
    await cargar();
    const conReportes = apiMonitoreoState.mock.calls.filter(([opts]) => opts.includeReports);
    expect(conReportes).toHaveLength(5);
  });
});

describe("scopes territoriales del arranque", () => {
  test("la sección de aterrizaje fuera de Monitoreo es Avance", () => {
    expect(seccionTerritorialDeAterrizaje("/", "")).toBe("avance");
    expect(seccionTerritorialDeAterrizaje("/hojas-ruta", "?seccion=muestra")).toBe("avance");
    expect(seccionTerritorialDeAterrizaje("/monitoreo", "?seccion=consultas")).toBe("consultas");
  });

  test("una sección sin scope propio no pide el corte completo", () => {
    expect(scopesTerritorialesDelArranque({ backendReady: true, phase: "field", scopesDelPerfil: [], scopeDeLaSeccion: "full" }))
      .toEqual(["advance_summary"]);
    expect(scopesTerritorialesDelArranque({ backendReady: true, phase: "pilot", scopesDelPerfil: [], scopeDeLaSeccion: "source" }))
      .toEqual(["advance_summary"]);
  });
});
