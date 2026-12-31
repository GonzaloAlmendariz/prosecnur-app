// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  apiCargaProcessingIntake: vi.fn(),
  apiCargaProcessingIntakeSave: vi.fn(),
  apiCargaAcreditacionBatchPreview: vi.fn(),
  apiCargaAcreditacionBatchPromote: vi.fn(),
}));
vi.mock("../../../../api/client", async (original) => ({ ...(await original<typeof import("../../../../api/client")>()), ...api }));

import type { CargaMonitoreoHandoffStatus, ProcessingIntakeRevision, PublicoDelTraslado } from "../../../../api/client";
import { TrasladoDeUnaFuente } from "./TrasladoDeUnaFuente";
import { TrasladoPorPublico } from "./TrasladoPorPublico";
import { formularioPropuesto, resumenDeExcluidas, trasladoDeUnaFuente } from "./trasladoModelo";

const revision = (id: string, actor_key = "") => ({
  revision_id: id, form_id: id, form_name: `Formulario ${id}`, is_latest: true, available: true, source: actor_key ? { actor_key } : null,
}) as unknown as ProcessingIntakeRevision;

const PUBLICOS: PublicoDelTraslado[] = [
  { actor_key: "estudiantes", actor: "Estudiantes", canales: ["Correo", "Teléfono"], respuestas: 328, efectivas: 295, excluidas: [{ motivo: "Parciales", respuestas: 22 }, { motivo: "Rechazos", respuestas: 11 }] },
  { actor_key: "administrativos", actor: "Administrativos", canales: ["Correo"], respuestas: 39, efectivas: 36, excluidas: [{ motivo: "Parciales", respuestas: 2 }, { motivo: "Rechazos", respuestas: 1 }] },
];

const estado = (cambios: Partial<CargaMonitoreoHandoffStatus> = {}) => ({
  ok: true, detected: true, universe: "source",
  counts: { processable: 599, validada: 0, revision: 0, no_defendible: 0, total: 634 },
  source: { label: "Aplicación en aulas", instrument_source: "local", instrument_available: true, instrument_needs_upload: false },
  sources: [{ source_id: "k", label: "Aplicación en aulas", kind: "kobo", counts: { processable: 599, total: 634 }, excluidas: [{ motivo: "Sin un aula del plan", respuestas: 19 }, { motivo: "No aprobadas en Kobo", respuestas: 16 }] }],
  existing_base: { present: false }, already_promoted: false, base_nombre_sugerido: "", ...cambios,
}) as unknown as CargaMonitoreoHandoffStatus;

let caja: HTMLDivElement;
let raiz: Root;
beforeEach(() => { vi.clearAllMocks(); caja = document.createElement("div"); document.body.append(caja); raiz = createRoot(caja); });
afterEach(async () => { await act(async () => raiz.unmount()); caja.remove(); });
const montar = async (nodo: React.ReactNode) => { await act(async () => { raiz.render(<MemoryRouter>{nodo}</MemoryRouter>); }); };
const boton = (texto: string) => [...caja.querySelectorAll("button")].find((b) => b.textContent?.trim() === texto);

describe("traslado de una sola base", () => {
  it("dice cuántas entran, cuántas no y por qué, y el botón lleva la cantidad", async () => {
    await montar(<TrasladoDeUnaFuente estado={estado()} fuenteId="k" ocupado={false} onFuente={vi.fn()} onTraer={vi.fn()} onSubirFormulario={vi.fn()} />);
    expect(caja.textContent).toContain("599 de 634 cuentan");
    expect(caja.textContent).toContain("Sin un aula del plan");
    expect(boton("Traer 599 respuestas")).toBeTruthy();
    const { filas, entran, total } = trasladoDeUnaFuente(estado(), "k");
    expect(filas.reduce((n, f) => n + f.cantidad, 0)).toBe(total);
    expect(filas.filter((f) => f.entra).reduce((n, f) => n + f.cantidad, 0)).toBe(entran);
  });

  it("si ninguna cuenta, dice la causa y lleva a Monitoreo en vez de ofrecer el traslado", async () => {
    const vacio = estado();
    vacio.sources![0].counts.processable = 0;
    await montar(<TrasladoDeUnaFuente estado={vacio} fuenteId="k" ocupado={false} onFuente={vi.fn()} onTraer={vi.fn()} onSubirFormulario={vi.fn()} />);
    expect(caja.textContent).toContain("Ninguna respuesta del corte cuenta como efectiva");
    expect(caja.textContent).toContain("Abrir Modelo en Monitoreo");
    expect([...caja.querySelectorAll("button")].some((b) => b.textContent?.startsWith("Traer"))).toBe(false);
  });
});

describe("traslado por público", () => {
  it("propone el formulario del público o el único del estudio, y no elige entre varios", () => {
    expect(formularioPropuesto(PUBLICOS[0], [revision("a")], [])).toBe("a");
    expect(formularioPropuesto(PUBLICOS[0], [revision("a"), revision("b", "estudiantes")], [])).toBe("b");
    expect(formularioPropuesto(PUBLICOS[0], [revision("a"), revision("b")], [])).toBe("");
    expect(formularioPropuesto(PUBLICOS[1], [revision("b", "estudiantes")], [])).toBe("");
  });

  it("resume lo que queda fuera sumando los públicos", () => {
    expect(resumenDeExcluidas(PUBLICOS)).toBe("36 respuestas quedan fuera: 24 parciales y 12 rechazos.");
    expect(resumenDeExcluidas([{ ...PUBLICOS[1], excluidas: [{ motivo: "Rechazos", respuestas: 1 }] }])).toBe("1 respuesta queda fuera: 1 rechazo.");
  });

  it("un botón guarda las asignaciones y crea las bases de todos los públicos", async () => {
    const plan = { ok: true, intake: { revision: 0, entries: [] }, revisions: [revision("a")], validation: {} };
    const pins = { intake_revision: 1 };
    api.apiCargaProcessingIntake.mockResolvedValue(plan);
    api.apiCargaProcessingIntakeSave.mockResolvedValue({ ...plan, intake: { revision: 1, entries: [] } });
    api.apiCargaAcreditacionBatchPreview.mockResolvedValue({ entries: [], pins, totals: { selected: 331 }, replacement_required: false, already_materialized: false });
    api.apiCargaAcreditacionBatchPromote.mockResolvedValue({ base_names: ["a", "b"], estudio: { n_bases: 2 } });
    const onCreadas = vi.fn();
    await montar(<TrasladoPorPublico sessionId="s" estado={estado({ publicos: PUBLICOS })} onCreadas={onCreadas} />);
    expect(caja.textContent).toContain("Correo y Teléfono");
    await act(async () => { boton("Crear 2 bases")!.click(); });
    const { entries } = api.apiCargaProcessingIntakeSave.mock.calls[0][0];
    expect(entries.map((e: { actor_key: string; base_label: string; instrument_revision_id: string }) => [e.actor_key, e.base_label, e.instrument_revision_id]))
      .toEqual([["estudiantes", "Estudiantes", "a"], ["administrativos", "Administrativos", "a"]]);
    expect(api.apiCargaAcreditacionBatchPromote).toHaveBeenCalledWith(pins, false);
    expect(onCreadas).toHaveBeenCalledWith({ n_bases: 2 });
    expect(caja.textContent).toContain("Se crearon 2 bases.");
  });

  it("un público que no calza con su formulario lo dice en su fila y no se crea ninguna base", async () => {
    const plan = { ok: true, intake: { revision: 0, entries: [] }, revisions: [revision("a")], validation: {} };
    api.apiCargaProcessingIntake.mockResolvedValue(plan);
    api.apiCargaProcessingIntakeSave.mockResolvedValue(plan);
    api.apiCargaAcreditacionBatchPreview.mockResolvedValue({
      entries: [{ actor_key: "estudiantes", blocking_reasons: [], compatibility: { ok: false, message: "", missing_columns: ["p1", "p2"] } }],
      pins: {}, totals: {}, replacement_required: false, already_materialized: false,
    });
    await montar(<TrasladoPorPublico sessionId="s" estado={estado({ publicos: PUBLICOS })} onCreadas={vi.fn()} />);
    await act(async () => { boton("Crear 2 bases")!.click(); });
    expect(caja.textContent).toContain("Al formulario le faltan respuestas de: p1, p2");
    expect(api.apiCargaAcreditacionBatchPromote).not.toHaveBeenCalled();
  });

  it("un formulario sin vincular a la encuesta del público se avisa antes de pulsar y no detiene a los demás", async () => {
    const plan = { ok: true, intake: { revision: 0, entries: [] }, revisions: [revision("a")], validation: {} };
    api.apiCargaProcessingIntake.mockResolvedValue(plan);
    const publicos = [{ ...PUBLICOS[0], formularios_sin_vinculo: ["a"] }, PUBLICOS[1]];
    await montar(<TrasladoPorPublico sessionId="s" estado={estado({ publicos })} onCreadas={vi.fn()} />);
    expect(caja.textContent).toContain("1 público respondió en SurveyMonkey");
    expect(boton("Crear 1 base")).toBeTruthy();
  });
});
