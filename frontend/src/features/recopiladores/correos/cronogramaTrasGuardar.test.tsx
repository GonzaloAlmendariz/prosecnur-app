// @vitest-environment happy-dom
// Al guardar el calendario académico, el aviso "Falta el calendario académico" se va sin salir de la pestaña.
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

const AVISO = "Falta el calendario académico: no se ha declarado ninguna fecha.";
const base = {
  resumen: { campanas: 1, invitaciones: 1, recordatorios: 0, envios: 1, sin_fecha: 0 },
  semanas: [{ numero: 1, desde: "2026-12-07", hasta: "2026-12-13", rotulo: "S1: 7-13 dic" }],
  dias: [{ fecha: "2026-12-10", letra: "J", dia: 10, mes: "dic" }],
  fases: [],
};
const sinCalendario = normalizarCronogramaDeEnvios({ ...base, avisos: [{ code: "sin_calendario_academico", detail: AVISO }], calendario_academico: { disponible: false, aviso: AVISO, eventos: [] } });
const evento = { id: "e1", nombre: "Feriado", desde: "2026-12-08", hasta: "2026-12-08" };
const conCalendario = normalizarCronogramaDeEnvios({ ...base, avisos: [], calendario_academico: { disponible: true, eventos: [evento], revision: 1 } });

const leer = vi.fn();
vi.mock("../../../api/materialCorreoCronograma", async (original) => ({
  ...(await original<typeof import("../../../api/materialCorreoCronograma")>()),
  apiMaterialCorreoCronograma: () => leer(),
  apiMaterialCorreoCronogramaExcel: vi.fn(),
}));
let guardar: ((c?: unknown) => void) | null = null;
vi.mock("./CalendarioAcademico", () => ({
  CalendarioAcademico: (p: { onGuardado: (c?: unknown) => void }) => { guardar = p.onGuardado; return null; },
}));

import { normalizarCronogramaDeEnvios } from "../../../api/materialCorreoCronograma";
import { CronogramaDeEnvios } from "./CronogramaDeEnvios";

describe("cronograma tras guardar el calendario académico", () => {
  it("relee el cronograma y quita el aviso viejo", async () => {
    leer.mockResolvedValueOnce(sinCalendario).mockResolvedValueOnce(conCalendario);
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const nodo = document.createElement("div");
    document.body.appendChild(nodo);
    const raiz = createRoot(nodo);
    await act(async () => { raiz.render(<CronogramaDeEnvios />); });
    expect(nodo.textContent).toContain(AVISO);
    await act(async () => { guardar!(conCalendario.calendario_academico); });
    expect(leer).toHaveBeenCalledTimes(2);
    expect(nodo.textContent).not.toContain(AVISO);
    act(() => raiz.unmount());
  });
});
