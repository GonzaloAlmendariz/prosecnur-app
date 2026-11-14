// @vitest-environment happy-dom
/**
 * A11 (segunda pasada, 2026-11-14), Analítica > Categorías con una lista armada
 * en campo como la de respondent en RMS: el panel dice por qué no trae
 * etiquetas, cada valor ocupa el lugar del código y la etiqueta sin "Sin
 * etiqueta" en cada fila, y al filtrar el detalle sigue a lo que queda visible.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { DataReviewVariable, VariableInstrumento } from "../../../api/analitica";
import { OrdenCategoriasPane } from "../panes/OrdenCategoriasPane";

const VARIABLES: VariableInstrumento[] = [
  { name: "Intro04", label: "¿Da su consentimiento?", tipo: "select_one", list_name: "yesno", categorica: true, lista_sin_opciones: false },
  { name: "respondent", label: "¿Quién responde?", tipo: "select_one", list_name: "${HH01_2_aux}", categorica: true, lista_sin_opciones: true },
];
const revision = (name: string, opciones: [string, string, number][]): DataReviewVariable => ({
  name, tipo_xlsform: "select_one", seccion: "", included: true, label_actual: name, label_original: name,
  n_non_missing: 0, n_missing: 0, opciones: opciones.map(([code, label, count]) => ({ code, label, count })),
});
const REVISION: DataReviewVariable[] = [
  revision("Intro04", [["1", "Sí", 413], ["0", "No", 0]]),
  revision("respondent", [["ACOSTA MENDOZA, Giovanny Jose", "", 1], ["abigail mendieta", "", 1]]),
];

vi.mock("../../../api/analitica", async (original) => ({
  ...(await original<typeof import("../../../api/analitica")>()),
  apiAnaliticaVariables: async () => ({ ok: true, variables: VARIABLES, grain: null }),
  apiAnaliticaDataReview: async () => ({ ok: true, variables: REVISION }),
}));

let host: HTMLDivElement;
let root: Root;
const texto = () => host.textContent ?? "";
const esperar = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const titulo = () => host.querySelector(".pulso-panel-de-mesa--categorias .pulso-panel-de-mesa-titulo")?.textContent ?? "";
const detalle = () => host.querySelector<HTMLElement>(".pulso-panel-de-mesa--categorias")?.textContent ?? "";

async function montar(foco: string) {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[`/procesamiento?seccion=analitica&pestana=orden&foco=${encodeURIComponent(foco)}`]}>
        <OrdenCategoriasPane />
      </MemoryRouter>,
    );
  });
  await esperar();
}

async function buscar(consulta: string) {
  const campo = host.querySelector<HTMLInputElement>('input[aria-label="Buscar lista o pregunta"]');
  if (!campo) throw new Error("No hay buscador");
  const fijar = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  await act(async () => {
    fijar?.call(campo, consulta);
    campo.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await esperar();
}

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("Categorías con una lista armada en campo", () => {
  it("dice la causa una vez y no repite Sin etiqueta en cada valor", async () => {
    await montar("${HH01_2_aux}");
    expect(texto()).toContain("Lista armada en campo.");
    expect(texto()).toContain("cada categoría es el valor registrado y no trae etiqueta");
    const filas = host.querySelectorAll(".categorias-categoria");
    expect(filas).toHaveLength(2);
    expect(host.querySelectorAll(".categorias-categoria .categorias-codigo")).toHaveLength(0);
    expect(host.querySelectorAll(".categorias-valor")).toHaveLength(2);
    expect(detalle()).not.toContain("Sin etiqueta");
    expect(detalle()).toContain("ACOSTA MENDOZA, Giovanny Jose");
  });

  it("una lista con opciones no lleva el aviso", async () => {
    await montar("yesno");
    expect(texto()).not.toContain("Lista armada en campo.");
    expect(host.querySelectorAll(".categorias-categoria .categorias-codigo")).toHaveLength(2);
  });

  it("al filtrar, el detalle pasa a la primera lista visible y con nada visible muestra el vacío", async () => {
    await montar("yesno");
    expect(titulo()).toContain("yesno");
    await buscar("respondent");
    expect(titulo()).toContain("${HH01_2_aux}");
    expect(detalle()).not.toContain("Sí");
    await buscar("zzz");
    expect(detalle()).toContain("Ninguna lista coincide con la búsqueda");
    await buscar("");
    expect(titulo()).toContain("yesno");
  });
});
