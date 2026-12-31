// @vitest-environment happy-dom
// X5, H9: una sugerida añadida dejaba de ofrecerse solo cuando el motor volvía
// a leer la lista, unos segundos después de guardar; mientras tanto seguía con
// "Añadir" y se podía duplicar. Ahora sale de la lista al guardarse.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { LecturaDelCatalogo } from "../../../../api/validacionCatalogo";
import { normalizarCatalogoCompleto, normalizarCatalogoDeReglas } from "../../../../api/validacionCatalogo";
import type { ReglaSemilla } from "../../types";

const PERIODO = {
  tipo: "rango_fecha",
  variables: ["fecha"],
  params: { min: "2026-10-13", max: "2026-10-30" },
  nombre: "Periodo de campo",
  mensaje: "Fuera del periodo de campo.",
  severidad: "warning",
  activa: true,
  semilla: { origen: "periodo", porque: "El grueso del campo va del 13 al 30." },
} as unknown as ReglaSemilla;
const HORAS = { ...PERIODO, variables: ["time_b_start", "time_b_end"], nombre: "Orden de horas" } as unknown as ReglaSemilla;

const semillas = vi.fn<() => Promise<{ semillas: ReglaSemilla[] }>>();
const crear = vi.fn(() => Promise.resolve({ ok: true, regla: { id: "C_001" } }));

vi.mock("../../../../api/client", () => ({
  apiV2InstrumentoReglaToggleActiva: vi.fn(),
  apiV2InstrumentoVariablesExcluidas: () => Promise.resolve({ variables: [] }),
  apiV2InstrumentoVariablesExcluidasSave: vi.fn(),
  apiV2Limpieza: () => Promise.resolve(null),
  apiV2ReglasCustomCreate: () => crear(),
  apiV2ReglasCustomDelete: vi.fn(),
  apiV2ReglasCustomList: () => Promise.resolve({ reglas: [] }),
  apiV2ReglasCustomSemillas: () => semillas(),
  apiV2ReglasCustomUpdate: vi.fn(),
}));
vi.mock("../../../../api/validacionAuditoria", () => ({ apiAuditar: vi.fn(), normalizarCifrasHallazgos: () => null }));
vi.mock("../../../../hooks/useJob", () => ({ useJob: () => ({ snapshot: null, error: null, cancel: vi.fn() }) }));
vi.mock("../../inventarioDeBase", () => ({ pedirInventario: () => Promise.resolve(null) }));
vi.mock("../../../../api/validacionCatalogo", async (original) => {
  const real = await original<typeof import("../../../../api/validacionCatalogo")>();
  return { ...real, pedirCatalogoCompleto: () => Promise.resolve(lectura()) };
});

function lectura(): LecturaDelCatalogo {
  const crudo = { plan_construido: true, reglas: [], familias: [], por_origen: {} };
  return { completo: normalizarCatalogoCompleto(crudo), ligero: normalizarCatalogoDeReglas(crudo) };
}

const { useMesaDeReglas } = await import("./useMesaDeReglas");
const { sinLaSugeridaAnadida } = await import("./modeloRecomendador");
let mesa: ReturnType<typeof useMesaDeReglas>;
function Sonda() {
  mesa = useMesaDeReglas({ alTerminarAuditoriaDelPanel: () => undefined });
  return null;
}

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  semillas.mockReset();
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

test("la sugerida guardada deja de ofrecerse antes de que el motor vuelva a leer la lista", async () => {
  semillas.mockResolvedValueOnce({ semillas: [PERIODO, HORAS] });
  await act(async () => root.render(<Sonda />));
  expect(mesa.complementos.semillas?.map((s) => s.nombre)).toEqual(["Periodo de campo", "Orden de horas"]);

  // La lista nueva tarda: no llega durante esta prueba.
  semillas.mockImplementationOnce(() => new Promise(() => undefined));
  const cuerpo = { ...PERIODO, semilla: undefined } as unknown as Parameters<typeof mesa.guardarDesdeElPanel>[0];
  await act(async () => {
    await mesa.guardarDesdeElPanel(cuerpo, { auditar: false, sugerida: PERIODO });
  });
  expect(crear).toHaveBeenCalledTimes(1);
  expect(mesa.complementos.semillas?.map((s) => s.nombre)).toEqual(["Orden de horas"]);
});

test("se reconoce por tipo, preguntas y parámetros, aunque llegue en otro objeto", () => {
  const copia = { ...PERIODO, variables: [...PERIODO.variables] };
  expect(sinLaSugeridaAnadida([PERIODO, HORAS], copia).map((s) => s.nombre)).toEqual(["Orden de horas"]);
});
