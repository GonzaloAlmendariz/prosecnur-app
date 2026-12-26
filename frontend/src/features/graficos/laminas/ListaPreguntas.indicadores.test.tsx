// @vitest-environment happy-dom
// F3.4 (ADR 0153 §5): la lista de las barras de indicadores sólo cita indicadores. Cada fila se nombra como en Analítica
// (nunca por "ind:tec"), el selector no ofrece preguntas de la base ni "Sin variable" y elegir agrega "base$ind:<id>".
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test, vi } from "vitest";
import type { VarWithSource } from "../useVariables";
import type { EstadoIndicadores } from "../useIndicadoresDeBase";

const v = (name: string, label: string, source: string): VarWithSource => ({ name, label, tipo: "select_one", seccion: "", list_name: "l", source });
const variables: VarWithSource[] = [v("ciclo", "Ciclo", "estudiantes"), v("sexo", "Sexo", "docentes")];
const sources = ["estudiantes", "docentes"].map((name) => ({ name, variables: variables.filter((x) => x.source === name) }));
const DOS_BASES = { sources, multi: true, variables, relacionBases: null, baseActiva: "estudiantes" as string | null, scope: "active", loading: false, error: "" };
// Un estudio de una sola base no declara cuál es la activa: el motor devuelve `active_base` vacío.
const UNA_BASE = { ...DOS_BASES, sources: [{ name: "default", variables: [v("ciclo", "Ciclo", "default")] }], multi: false, variables: [v("ciclo", "Ciclo", "default")], baseActiva: null };
let estudio = DOS_BASES;
vi.mock("../useVariables", async (orig) => ({
  ...(await orig<typeof import("../useVariables")>()),
  useVariables: () => estudio,
}));

const TRES_INDICADORES: EstadoIndicadores = {
  fase: "lista",
  indicadores: [
    { id: "tec", nombre: "Satisfacción con la tecnología", tipo: "porcentaje", unidad: "%" },
    { id: "fin", nombre: "Satisfacción con el financiamiento", tipo: "porcentaje", unidad: "%" },
    { id: "neg", nombre: "Balance de opinión", tipo: "neto", unidad: "puntos" },
  ],
};
let estado = TRES_INDICADORES;
vi.mock("../useIndicadoresDeBase", () => ({
  useIndicadoresDeBase: (base: string | null, activo: boolean) => (base && activo ? estado : { fase: "inactivo" }),
}));

let root: Root | null = null;
let host: HTMLDivElement | null = null;

async function montar(valor: unknown, onCambio = vi.fn()) {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const { ListaPreguntas } = await import("./ListaPreguntas");
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  const h = host;
  const r = root;
  act(() => r.render(createElement(MemoryRouter, null, createElement(ListaPreguntas, {
    valor, onCambio, admiteIndicadores: true, soloIndicadores: true, excluirTiposIndicador: ["neto"],
  }))));
  return { host: h, onCambio };
}

afterEach(() => {
  const r = root;
  if (r) act(() => r.unmount());
  host?.remove();
  root = null;
  host = null;
  document.body.innerHTML = "";
  estudio = DOS_BASES;
  estado = TRES_INDICADORES;
});

describe("ListaPreguntas con indicadores", () => {
  test("nombra cada indicador por su nombre y el agregado dice Agregar indicador", async () => {
    const { host: h } = await montar(["estudiantes$ind:tec", "estudiantes$ind:xyz"]);
    const quitar = [...h.querySelectorAll("button[aria-label^='Acciones de']")].map((b) => b.getAttribute("aria-label"));
    expect(quitar).toEqual(["Acciones de Satisfacción con la tecnología", "Acciones de Indicador retirado"]);
    expect(h.textContent).not.toContain("ind:tec");
    expect(h.textContent).toContain("Agregar indicador");
  });

  test("el selector sólo ofrece indicadores admitidos y agrega la ref con su base", async () => {
    const { host: h, onCambio } = await montar(["estudiantes$ind:tec"]);
    const nueva = h.querySelector<HTMLButtonElement>(".pulso-lb-pie .pulso-gv2-variable-trigger");
    act(() => nueva?.click());
    const lista = document.querySelector('[role="listbox"][aria-label="Indicadores disponibles"]');
    expect(lista).toBeTruthy();
    const opciones = [...(lista?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? [])];
    expect(opciones.map((o) => o.querySelector("strong")?.textContent)).toEqual([
      "Satisfacción con la tecnología", "Satisfacción con el financiamiento",
    ]);
    expect(lista?.textContent).not.toContain("Ciclo");
    expect(lista?.textContent).not.toContain("Sin variable");
    act(() => opciones[1].click());
    expect(onCambio).toHaveBeenCalledWith(["estudiantes$ind:tec", "estudiantes$ind:fin"]);
  });

  test("sin indicadores admitidos el selector lo dice dentro de su lista", async () => {
    estado = { fase: "lista", indicadores: [{ id: "neg", nombre: "Balance de opinión", tipo: "neto", unidad: "puntos" }] };
    const { host: h } = await montar([]);
    act(() => h.querySelector<HTMLButtonElement>(".pulso-gv2-variable-trigger")?.click());
    const lista = document.querySelector('[role="listbox"][aria-label="Indicadores disponibles"]');
    expect(lista?.textContent).toContain("Sin indicadores en esta base.");
    expect(lista?.querySelectorAll('[role="option"]')).toHaveLength(0);
  });

  test("en un estudio de una sola base nombra los indicadores y el selector cuenta indicadores, no preguntas", async () => {
    estudio = UNA_BASE;
    const { host: h } = await montar(["ind:tec", "ind:fin"]);
    const filas = [...h.querySelectorAll("button[aria-label^='Acciones de']")].map((b) => b.getAttribute("aria-label"));
    expect(filas).toEqual(["Acciones de Satisfacción con la tecnología", "Acciones de Satisfacción con el financiamiento"]);
    act(() => [...h.querySelectorAll("button")].find((b) => b.textContent?.includes("Agregar indicador"))!.click());
    const dialogo = document.querySelector("[role='dialog']")!.textContent!;
    expect(dialogo).toContain("2 disponibles");
    expect(dialogo).not.toContain("default");
    expect(dialogo).not.toContain("Mostrando");
  });
});
