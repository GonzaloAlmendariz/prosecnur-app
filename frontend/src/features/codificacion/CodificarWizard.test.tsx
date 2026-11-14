// @vitest-environment happy-dom
/**
 * La pestaña Codificar montada con la API simulada: mientras se leen las preguntas no se escribe ningún
 * conteo (antes "Preguntas 0"); la numérica tiene la misma anatomía que las demás en la lista (porcentaje
 * y barra, antes vacía); y en una de opción única agrupar categorías es una acción de la pregunta, no un
 * tercer conmutador.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { PreguntaAbierta, RespuestasResponse } from "../../api/codificacion";
import { useAvances } from "./avanceStore";
import { pregunta } from "./preguntas/unidadesDePrueba";

const api = vi.hoisted(() => ({ preguntas: vi.fn(), respuestas: vi.fn(), grupos: vi.fn(), sugerencias: vi.fn() }));
vi.mock("../../api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../api/client")>()),
  apiCodifPreguntasAbiertas: api.preguntas,
  apiCodifRespuestas: api.respuestas,
  apiCodifGrupos: api.grupos,
}));
vi.mock("../../api/codificacion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../api/codificacion")>()),
  apiCodifPreguntasAbiertas: api.preguntas,
  apiCodifRespuestas: api.respuestas,
  apiCodifGrupos: api.grupos,
  apiCodifSugerenciasSeccion: api.sugerencias,
}));

const { CodificarWizard } = await import("./CodificarWizard");

const PREGUNTAS: PreguntaAbierta[] = [
  pregunta("edad", "integer", { q_order: 1, marcada: true, n_respuestas: 4, n_unicas: 3 }),
  pregunta("sexo", "select_one", { q_order: 2, marcada: true, n_respuestas: 4, n_unicas: 2 }),
];

const EDAD: RespuestasResponse = {
  ok: true,
  parent: "edad",
  col_efectiva: "edad",
  tipo: "integer",
  modo_so: "",
  respuestas: [
    { texto_normalizado: "20", texto: "20", variantes: 1, frecuencia: 2, uuids: [] },
    { texto_normalizado: "30", texto: "30", variantes: 1, frecuencia: 1, uuids: [] },
    { texto_normalizado: "70", texto: "70", variantes: 1, frecuencia: 1, uuids: [] },
  ],
  grupos: [{ id: "g1", codigo: "1", etiqueta: "Menor de 40", respuestas: [], regla: { tipo: "lte", value: 39 }, origen: "nuevo" }],
};

const SEXO: RespuestasResponse = {
  ok: true,
  parent: "sexo",
  col_efectiva: "sexo",
  tipo: "select_one",
  modo_so: "",
  respuestas: [{ texto_normalizado: "1", texto: "Mujer", variantes: 1, frecuencia: 4, uuids: [] }],
  grupos: [],
  opciones_existentes: [{ codigo: "1", etiqueta: "Mujer" }],
};

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  useAvances.getState().vaciar();
  api.preguntas.mockReset().mockResolvedValue({ ok: true, preguntas: PREGUNTAS });
  api.respuestas.mockReset().mockImplementation(async (parent: string) => (parent === "edad" ? EDAD : SEXO));
  api.grupos.mockReset().mockResolvedValue({ ok: true });
  api.sugerencias.mockReset();
  host = document.createElement("div");
  host.className = "pulso-codificacion-frame";
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function render(foco: string) {
  root.render(
    <MemoryRouter initialEntries={[`/procesamiento?seccion=codificacion&pestana=codificar&foco=${foco}`]}>
      <CodificarWizard onBackToOrganizar={() => undefined} />
    </MemoryRouter>,
  );
}

const panelPreguntas = () => host.querySelector(".pulso-panel-de-mesa--preguntas");

describe("Codificar: la pestaña", () => {
  test("mientras se leen las preguntas no se escribe un conteo en cero", () => {
    api.preguntas.mockReturnValue(new Promise(() => undefined));
    act(() => render("edad"));
    expect(panelPreguntas()?.querySelector(".pulso-panel-de-mesa-conteo")).toBeNull();
    expect(panelPreguntas()?.querySelector(".pulso-skeleton")).not.toBeNull();
    expect(host.querySelector(".pulso-panel-de-mesa--respuestas .pulso-skeleton")).not.toBeNull();
  });

  test("la numérica lleva porcentaje y barra en la lista, como las demás", async () => {
    await act(async () => render("edad"));
    const fila = host.querySelector<HTMLElement>('.pulso-cc-preguntas-fila[aria-current="true"]');
    expect(fila?.querySelector(".pulso-cc-preguntas-pct")?.textContent).toBe("75 %");
    const barra = fila?.querySelector<HTMLElement>(".pulso-cc-preguntas-barra > span");
    expect(barra?.style.getPropertyValue("--cc-avance")).toBe("0.75");
  });

  test("en una de opción única, agrupar categorías es una acción de la pregunta y no un tercer conmutador", async () => {
    await act(async () => render("sexo"));
    expect(host.querySelector('[role="radiogroup"][aria-label="Cómo codificar esta pregunta"]')).toBeNull();
    const agrupar = Array.from(host.querySelectorAll<HTMLButtonElement>(".pulso-cc-pregunta-acciones button")).find(
      (b) => b.getAttribute("aria-label") === "Agrupar categorías",
    );
    expect(agrupar).toBeDefined();
    expect(host.querySelector('.pulso-cc-pregunta-acciones button[aria-keyshortcuts="?"]')).not.toBeNull();
  });
});
