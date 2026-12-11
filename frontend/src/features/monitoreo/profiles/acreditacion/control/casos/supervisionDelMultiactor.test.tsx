// @vitest-environment happy-dom
/**
 * Supervisión del multiactor por público (decisión de Gonzalo, 2026-12-11):
 * cada ronda sale de las efectivas de un público telefónico. Fixture
 * sintético: públicos "Estudiantes" y "Docentes", códigos EST/DOC inventados.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MonitoreoAcreditacionReports, MonitoreoState } from "../../../../../../api/client";

const api = vi.hoisted(() => ({
  apiSupervisionPreviaRonda: vi.fn(),
  apiSupervisionMarcados: vi.fn(),
  apiSupervisionNuevaRonda: vi.fn(),
}));
vi.mock("../../../../../../api/monitoreoTelefonico", async (original) => ({
  ...(await original<typeof import("../../../../../../api/monitoreoTelefonico")>()),
  ...api,
}));

import { SupervisionDelMultiactor } from "./SupervisionDelMultiactor";
import { publicosTelefonicos, reportesDelPublico } from "../../../telefonico/control/supervisionPorPublico";
import { filasDeBloque } from "../../../telefonico/navegacion/bloques";
import { useMarcadosDeSupervisionStore } from "../../../telefonico/control/marcadosDeSupervision";

function reportes(bloques: Record<string, Array<Record<string, unknown>>>): MonitoreoAcreditacionReports {
  return {
    generated_at: "2026-12-11T10:00:00",
    sheets: [{ id: "monitoreo_telefonico", blocks: Object.entries(bloques).map(([id, rows]) => ({ id, rows })) }],
  } as unknown as MonitoreoAcreditacionReports;
}

const ESTADO = {
  config: { monitoreo_profile: { family: "acreditacion", units: [
    { id: "estudiantes", actor: "Estudiantes", phone: { enabled: true } },
    { id: "docentes", actor: "Docentes", phone: { enabled: true } },
    { id: "egresados", actor: "Egresados" },
  ] } },
  sources: [],
} as unknown as MonitoreoState;

const base = (cod: string, publico: string, enumerador: string, disponible = "Sí", sinRonda = "") => ({
  CodPulso: cod, Enumerador: enumerador, "Categoría": publico, "Fecha Kobo": "2026-12-10", Corta: "No", Disponible: disponible,
  "Sin ronda": sinRonda,
});

// Antes de guardar: la Ronda 1 sin guardar sorteó sobre todos los públicos.
const SIN_GUARDAR = reportes({
  supervision_resumen: [
    { Indicador: "Base", Valor: "5" }, { Indicador: "Declarados", Valor: "3" }, { Indicador: "Casos", Valor: "3" },
    { Indicador: "Semilla", Valor: "7" }, { Indicador: "Hoja", Valor: "sin_hoja" }, { Indicador: "Efectivas sin ronda", Valor: "0" },
    { Indicador: "Cortas sin ronda", Valor: "0" },
  ],
  supervision_base: [
    base("EST-001", "Estudiantes", "Op-01"), base("EST-002", "Estudiantes", "Op-02"), base("EST-003", "Estudiantes", "Op-01"),
    base("DOC-001", "Docentes", "Op-01"), base("DOC-002", "Docentes", "Op-03"),
  ],
  supervision_rondas: [{ Ronda: 1, Guardada: "No", Universo: 5, Casos: 3, Sorteados: 3, "Al azar": 3, Público: "" }],
  supervision_casos: [
    { N: 1, CodPulso: "EST-001", Enumerador: "Op-01", "Categoría": "Estudiantes", Ronda: 1, Origen: "sorteo" },
    { N: 2, CodPulso: "EST-002", Enumerador: "Op-02", "Categoría": "Estudiantes", Ronda: 1, Origen: "sorteo" },
    { N: 3, CodPulso: "DOC-002", Enumerador: "Op-03", "Categoría": "Docentes", Ronda: 1, Origen: "sorteo" },
  ],
  supervision_reparto: [
    { Enumerador: "Op-01", Efectivas: 3, Casos: 1, Ronda: 1 }, { Enumerador: "Op-02", Efectivas: 1, Casos: 1, Ronda: 1 },
    { Enumerador: "Op-03", Efectivas: 1, Casos: 1, Ronda: 1 },
  ],
});

// Con rondas: la 1 de Docentes y la 2 de Estudiantes.
const CON_RONDAS = reportes({
  supervision_resumen: [
    { Indicador: "Base", Valor: "5" }, { Indicador: "Casos", Valor: "3" }, { Indicador: "Hoja", Valor: "sin_hoja" },
    { Indicador: "Efectivas sin ronda", Valor: "1" }, { Indicador: "Cortas sin ronda", Valor: "0" },
  ],
  supervision_base: [
    // EST-003 entró después de la Ronda 2; DOC-001 estuvo en el universo de la Ronda 1 sin salir elegido.
    base("EST-001", "Estudiantes", "Op-01", "No", "No"), base("EST-002", "Estudiantes", "Op-02", "No", "No"),
    base("EST-003", "Estudiantes", "Op-01", "Sí", "Sí"),
    base("DOC-001", "Docentes", "Op-01", "Sí", "No"), base("DOC-002", "Docentes", "Op-03", "No", "No"),
  ],
  supervision_rondas: [
    { Ronda: 1, Guardada: "Sí", Universo: 2, Casos: 1, "Selección": "dirigida", "Al azar": 1, Público: "Docentes", "Campaña": "telefonica.doc" },
    { Ronda: 2, Guardada: "Sí", Universo: 3, Casos: 2, "Selección": "dirigida", "Al azar": 2, Público: "Estudiantes", "Campaña": "" },
  ],
  supervision_casos: [
    { N: 1, CodPulso: "DOC-002", Enumerador: "Op-03", "Categoría": "Docentes", Ronda: 1, Motivo: "aleatorio" },
    { N: 1, CodPulso: "EST-001", Enumerador: "Op-01", "Categoría": "Estudiantes", Ronda: 2, Motivo: "aleatorio" },
    { N: 2, CodPulso: "EST-002", Enumerador: "Op-02", "Categoría": "Estudiantes", Ronda: 2, Motivo: "aleatorio" },
  ],
  supervision_reparto: [
    { Enumerador: "Op-03", Efectivas: 2, Casos: 1, Ronda: 1 },
    { Enumerador: "Op-01", Efectivas: 2, Casos: 1, Ronda: 2 }, { Enumerador: "Op-02", Efectivas: 1, Casos: 1, Ronda: 2 },
  ],
  discrepancias_telefonicas: [
    { Sentido: "hoja_sin_kobo", CodPulso: "EST-009", Público: "Estudiantes" },
    { Sentido: "hoja_sin_kobo", CodPulso: "DOC-009", Público: "Docentes" },
  ],
});

describe("supervisionPorPublico", () => {
  it("lista solo los públicos con canal telefónico", () => {
    expect(publicosTelefonicos(ESTADO)).toEqual([{ id: "estudiantes", actor: "Estudiantes" }, { id: "docentes", actor: "Docentes" }]);
    expect(publicosTelefonicos(null)).toEqual([]);
  });

  it("la Ronda 1 sin guardar queda con los casos del público y sus cifras recontadas", () => {
    const est = reportesDelPublico(SIN_GUARDAR, "Estudiantes");
    expect(filasDeBloque(est, ["supervision_base"]).map((f) => f.CodPulso)).toEqual(["EST-001", "EST-002", "EST-003"]);
    expect(filasDeBloque(est, ["supervision_casos"]).map((f) => f.CodPulso)).toEqual(["EST-001", "EST-002"]);
    expect(filasDeBloque(est, ["supervision_rondas"])[0]).toMatchObject({ Universo: 3, Casos: 2 });
    // El reparto se recuenta sobre el público: Op-01 tiene 2 efectivas de Estudiantes, no 3.
    expect(filasDeBloque(est, ["supervision_reparto"])).toEqual(expect.arrayContaining([
      expect.objectContaining({ Enumerador: "Op-01", Efectivas: 2, Casos: 1 }),
      expect.objectContaining({ Enumerador: "Op-02", Efectivas: 1, Casos: 1 }),
    ]));
    expect(filasDeBloque(est, ["supervision_reparto"]).some((f) => f.Enumerador === "Op-03")).toBe(false);
    const resumen = Object.fromEntries(filasDeBloque(est, ["supervision_resumen"]).map((f) => [f.Indicador, f.Valor]));
    expect(resumen).toMatchObject({ Base: "3", Casos: "2", "Efectivas sin ronda": "0", Semilla: "7" });
  });

  it("si la Ronda 1 sin guardar no trae casos del público, el público no la ve y puede pedir una nueva", () => {
    const sinDocentes = reportes({
      supervision_base: [base("EST-001", "Estudiantes", "Op-01"), base("DOC-001", "Docentes", "Op-01")],
      supervision_rondas: [{ Ronda: 1, Guardada: "No", Universo: 2, Casos: 1, Sorteados: 1, "Al azar": 1, Público: "" }],
      supervision_casos: [{ N: 1, CodPulso: "EST-001", Enumerador: "Op-01", "Categoría": "Estudiantes", Ronda: 1, Origen: "sorteo" }],
      supervision_reparto: [{ Enumerador: "Op-01", Efectivas: 2, Casos: 1, Ronda: 1 }],
    });
    const doc = reportesDelPublico(sinDocentes, "Docentes");
    expect(filasDeBloque(doc, ["supervision_rondas"])).toEqual([]);
    expect(filasDeBloque(doc, ["supervision_reparto"])).toEqual([]);
    expect(filasDeBloque(reportesDelPublico(sinDocentes, "Estudiantes"), ["supervision_rondas"])).toHaveLength(1);
  });

  it("con rondas guardadas, cada público ve las suyas y sus casos de la hoja", () => {
    const doc = reportesDelPublico(CON_RONDAS, "docentes");
    expect(filasDeBloque(doc, ["supervision_rondas"]).map((f) => f.Ronda)).toEqual([1]);
    expect(filasDeBloque(doc, ["supervision_casos"]).map((f) => f.CodPulso)).toEqual(["DOC-002"]);
    expect(filasDeBloque(doc, ["discrepancias_telefonicas"]).map((f) => f.CodPulso)).toEqual(["DOC-009"]);
    const est = reportesDelPublico(CON_RONDAS, "Estudiantes");
    const resumen = Object.fromEntries(filasDeBloque(est, ["supervision_resumen"]).map((f) => [f.Indicador, f.Valor]));
    expect(resumen["Efectivas sin ronda"]).toBe("1");
    // Docentes: DOC-001 no salió elegida, pero estuvo en el universo de su ronda; no es nueva.
    const resumenDoc = Object.fromEntries(filasDeBloque(doc, ["supervision_resumen"]).map((f) => [f.Indicador, f.Valor]));
    expect(resumenDoc["Efectivas sin ronda"]).toBe("0");
  });
});

describe("Control › Supervisión del multiactor", () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    vi.useFakeTimers();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    Object.values(api).forEach((fn) => fn.mockReset());
    api.apiSupervisionMarcados.mockResolvedValue({ marcados: [], supervisados: [] });
    useMarcadosDeSupervisionStore.setState({ marcados: [], cargado: false, enCurso: [], error: null, supervisados: [] });
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.useRealTimers();
  });
  const esperar = async () => { await act(async () => { await vi.runAllTimersAsync(); }); };

  it("elige el público en el foco y muestra solo sus rondas; la nueva ronda sigue la numeración del estudio", async () => {
    act(() => root.render(<MemoryRouter initialEntries={["/monitoreo?foco=docentes"]}><SupervisionDelMultiactor reports={CON_RONDAS} state={ESTADO} /></MemoryRouter>));
    await esperar();
    const opciones = [...host.querySelectorAll('[role="radio"]')].map((b) => [b.textContent, b.getAttribute("aria-checked")]);
    expect(opciones).toEqual([["Estudiantes", "false"], ["Docentes", "true"]]);
    const rondas = [...host.querySelectorAll(".mon-sup-ronda strong")].map((s) => s.textContent);
    expect(rondas).toEqual(["Ronda 1"]);
    expect([...host.querySelectorAll(".mon-sup-tabla tbody th")].map((th) => th.textContent)).toEqual(["DOC-002"]);
    api.apiSupervisionPreviaRonda.mockResolvedValue({
      numero: 3, porcentaje: 30, universo: 0, tamano: 0, casos: 1,
      porMotivo: { corta: 0, efectiva_sin_envio: 1, marcado: 0, sospecha: 0, aleatorio: 0 }, reparto: [], avisos: [],
    });
    const nueva = [...host.querySelectorAll("button")].find((b) => b.textContent?.includes("Nueva ronda"));
    await act(async () => { nueva?.click(); });
    await esperar();
    expect(document.body.querySelector("#mon-sup-nueva-titulo")?.textContent).toBe("Nueva ronda: Ronda 3, Docentes");
    expect(api.apiSupervisionPreviaRonda).toHaveBeenCalledWith(expect.objectContaining({ publico: "Docentes" }), expect.anything());
  });

  it("guardar tal cual la Ronda 1 sin guardar manda el público", async () => {
    api.apiSupervisionNuevaRonda.mockResolvedValue({ rondas: [], state: null, marcados: [], supervisados: [] });
    act(() => root.render(<MemoryRouter><SupervisionDelMultiactor reports={SIN_GUARDAR} state={ESTADO} /></MemoryRouter>));
    await esperar();
    expect([...host.querySelectorAll(".mon-sup-tabla tbody th")].map((th) => th.textContent)).toEqual(["EST-001", "EST-002"]);
    const guardar = [...host.querySelectorAll("button")].find((b) => b.textContent?.includes("tal cual"));
    await act(async () => { guardar?.click(); });
    expect(api.apiSupervisionNuevaRonda).toHaveBeenCalledWith({ talCual: true, publico: "Estudiantes" });
  });

  it("sin públicos telefónicos lo dice y dice dónde se declaran los canales", () => {
    act(() => root.render(<MemoryRouter><SupervisionDelMultiactor reports={CON_RONDAS} state={null} /></MemoryRouter>));
    expect(host.textContent).toContain("Sin públicos telefónicos");
    expect(host.textContent).toContain("Material de campo");
  });
});
