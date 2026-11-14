// @vitest-environment happy-dom
/**
 * Codificación, Aplicar con una numérica por rangos (segunda pasada, H5).
 *
 * El avance de una numérica no lo lleva `avanceStore` (que solo lee las de texto): sale de sus rangos. Antes la
 * pantalla esperaba ese avance para declararse lista y nunca llegaba: con RMS la marca `data-audit-ready` no
 * aparecía en 240 s y la fila de la edad iba sin estado. Ahora la fila dice su estado como las demás y la
 * pantalla queda lista.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PreguntaAbierta } from "../../../api/codificacion";
import type { PlanAdaptacion, PlanPregunta } from "../../../api/dashboard";

const espia = vi.hoisted(() => ({ plan: vi.fn(), preguntas: vi.fn(), respuestas: vi.fn() }));

vi.mock("../../../lib/SessionContext", () => ({
  useSession: () => ({ sessionId: "sid-1", refresh: async () => {} }),
}));
vi.mock("../../../api/dashboard", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../api/dashboard")>()),
  apiCodifPlanAdaptacion: espia.plan,
}));
vi.mock("../../../api/codificacion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../api/codificacion")>()),
  apiCodifPreguntasAbiertas: espia.preguntas,
  apiCodifRespuestas: espia.respuestas,
}));
vi.mock("../useBaseYaCodificada", () => ({ useBaseYaCodificada: () => false }));
vi.mock("../../../hooks/useJob", () => ({ iniciarJobPoll: () => () => undefined }));

const { AdaptarPane } = await import("../AdaptarPane");
const { useAvances } = await import("../avanceStore");
const { useAplicarAvisosStore } = await import("../aplicarAvisosStore");
const { avancesListos, preguntasConAvance } = await import("./useAvanceParaAplicar");

function abierta(parcial: Partial<PreguntaAbierta> & Pick<PreguntaAbierta, "parent" | "tipo">): PreguntaAbierta {
  return {
    parent_label: parcial.parent, subtipo: "" as PreguntaAbierta["subtipo"], modo_so: "", text_col: "", parent_col: parcial.parent,
    list_norm: "", col_efectiva: parcial.parent, n_respuestas: 0, n_unicas: 0, n_codificadas: 0, status: "pendiente" as PreguntaAbierta["status"],
    habilitada: true, preview: [], section: "", section_label: "", q_order: null, candidatos_texto: [], pareja: null,
    marcada: true, marcada_auto: false, ...parcial,
  };
}

function enPlan(parcial: Partial<PlanPregunta> & Pick<PlanPregunta, "parent">): PlanPregunta {
  return {
    parent_label: "", tipo: "text", modo_so: "", text_col: "", nueva_variable: `${parcial.parent}_recod`,
    n_grupos: 1, n_codigos_nuevos: 1, n_codigos_reutilizados: 0, n_respuestas_afectadas: 26,
    codigos_nuevos: [], codigos_reutilizados: [], bridge_soportado: true, ...parcial,
  };
}

const EDAD = abierta({ parent: "edad", tipo: "integer", n_respuestas: 29, n_unicas: 2, n_codificadas: 1, q_order: 1 });
const OCUPACION = abierta({ parent: "ocupacion", tipo: "text", n_respuestas: 10, n_unicas: 4, n_codificadas: 0, q_order: 2 });
const PLAN: PlanAdaptacion = {
  ok: true,
  preguntas: [
    enPlan({ parent: "edad", parent_label: "Edad", tipo: "integer" }),
    enPlan({ parent: "ocupacion", parent_label: "Ocupación", tipo: "text" }),
  ],
  totales: { n_preguntas: 2, n_variables_nuevas: 2, n_codigos_nuevos: 2, n_codigos_reutilizados: 0 },
  respuestas_cambiaron: false,
};

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  espia.plan.mockReset();
  espia.preguntas.mockReset();
  espia.respuestas.mockReset();
  useAvances.getState().vaciar();
  useAplicarAvisosStore.getState().reset();
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
});

async function montar() {
  await act(async () => {
    root.render(<AdaptarPane base="egresados" onBackToCodificar={() => undefined} />);
  });
  // Las lecturas encadenadas (preguntas, luego las respuestas de cada numérica) terminan en microtareas.
  for (let i = 0; i < 4; i += 1) await act(async () => { await Promise.resolve(); });
}

const estadoDeFila = (parent: string) =>
  Array.from(host.querySelectorAll<HTMLElement>('li[role="option"]'))
    .find((f) => f.querySelector(".pulso-ficha-pregunta-codigo")?.textContent === parent)
    ?.querySelector(".pulso-aplicar-estado")?.textContent ?? null;

describe("Aplicar con una numérica por rangos", () => {
  it("la pantalla se declara lista y la fila de la numérica dice su estado, sacado de sus rangos", async () => {
    espia.plan.mockResolvedValue(PLAN);
    espia.preguntas.mockResolvedValue({ ok: true, preguntas: [EDAD, OCUPACION] });
    // 35 años (26 casos) cae en "18 o más"; 17 años (3 casos) no cae en ningún rango: faltan 3.
    espia.respuestas.mockImplementation(async (parent: string) => ({
      ok: true,
      parent,
      respuestas: [
        { texto_normalizado: "35", texto: "35", variantes: 1, frecuencia: 26, uuids: [] },
        { texto_normalizado: "17", texto: "17", variantes: 1, frecuencia: 3, uuids: [] },
      ],
      grupos: [{ id: "g1", codigo: "1", etiqueta: "18 o más", respuestas: [], regla: { tipo: "gte", value: 18 } }],
    }));
    await montar();

    expect(espia.respuestas).toHaveBeenCalledWith("edad");
    expect(host.querySelector("[data-audit-ready]")?.getAttribute("data-audit-ready")).toBe("codificacion-adaptar");
    expect(estadoDeFila("edad")).toBe("Faltan 3");
    expect(estadoDeFila("ocupacion")).toBe("Faltan 10");
  });

  it("mientras no llega el avance de la numérica, la pantalla todavía no se declara lista", async () => {
    espia.plan.mockResolvedValue(PLAN);
    espia.preguntas.mockResolvedValue({ ok: true, preguntas: [EDAD, OCUPACION] });
    espia.respuestas.mockImplementation(() => new Promise(() => undefined));
    await montar();
    expect(host.querySelector("[data-audit-ready]")).toBeNull();
  });
});

describe("avancesListos", () => {
  it("una pregunta del plan sin avance que leer no retiene la pantalla; una con avance pendiente, sí", () => {
    const conAvance = preguntasConAvance([EDAD, OCUPACION]);
    expect([...conAvance].sort()).toEqual(["edad", "ocupacion"]);
    const mapa = new Map([["ocupacion", { decididas: 0, total: 10 }]]);
    expect(avancesListos(["ocupacion", "agrupada"], conAvance, mapa)).toBe(true);
    expect(avancesListos(["ocupacion", "edad"], conAvance, mapa)).toBe(false);
  });
});
