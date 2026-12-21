// @vitest-environment happy-dom
// Elegir una plantilla muestra su adelanto y no lee el cuestionario (Gonzalo, 2026-11-12): la lectura pesada
// (POST /api/graficos/plan/estructura) sólo ocurre al pulsar "Ver secciones y preguntas", una sola vez por plantilla, y
// el plan sugerido sólo al crear. Reemplazar un informe armado se deshace desde el toast (G5, hallazgo 16).

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EstructuraDelInforme } from "../../../api/graficosEstructura";

const estructura: EstructuraDelInforme = {
  perfil: "",
  laminasFijas: 2,
  avisos: [],
  secciones: [{
    titulo: "Hogar",
    preguntas: [{ ref: "p1", etiqueta: "Tamaño del hogar", tipo: "Opción única", grafico: "barras", graficosPosibles: ["barras"], laminas: 1, dentro: true, porRegistro: false }],
  }],
} as unknown as EstructuraDelInforme;

const api = vi.hoisted(() => ({
  estructura: vi.fn(),
  planSugerido: vi.fn(),
  ppt: vi.fn(),
  ejecutar: vi.fn(),
}));

vi.mock("../../../api/graficosEstructura", () => ({ apiGraficosEstructuraInforme: api.estructura }));
vi.mock("../../../api/client", () => ({ apiGraficosPlanSugerido: api.planSugerido, apiGraficosTemplates: vi.fn() }));
vi.mock("../../../api/graficos", async (original) => ({ ...(await original<object>()), apiGraficosPpt: api.ppt }));
vi.mock("../../../components/entregables/useGeneracion", () => ({
  useGeneracion: () => ({ estado: { fase: "inactiva" }, ejecutar: api.ejecutar, seguirJob: vi.fn(), cerrar: vi.fn() }),
}));
vi.mock("../../../api/planner", () => ({
  apiPlannerEstado: async () => ({ planner: { estudio: { nombre: "Estudio", codigo: "E1", cliente: "Otro" } } }),
}));
vi.mock("../usePptStyleProfiles", () => ({ usePptStyleProfiles: () => ({ profiles: [], loading: false, error: "" }) }));
vi.mock("../useGraficosRegistry", () => ({ useGraficosRegistry: () => ({ registry: null, slidesById: {}, graficadoresById: {} }) }));
vi.mock("../useVariables", () => ({ useVariables: () => ({ variables: [], multi: false, relacionBases: null, sources: [] }) }));
vi.mock("../../../lib/navegacion/useDireccion", async (original) => ({ ...(await original<object>()), useSeccion: () => ({ irA: vi.fn() }) }));
vi.mock("../../project/ProjectShell", () => ({ useOptionalProjectShell: () => null }));

const { usePlanStore } = await import("../store");
const { useToasterStore } = await import("../../../components/toasterStore");
const aplicarReal = usePlanStore.getState().aplicarPlanSugerido;
const { default: PestanaPlantillas } = await import("./PestanaPlantillas");

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  api.estructura.mockReset().mockResolvedValue(estructura);
  api.planSugerido.mockReset().mockResolvedValue({ plan: { slides: [{ id: "n1", tipo: "p_slide_portada", payload: { titulo: "Nuevo" } }] } });
  api.ppt.mockReset().mockResolvedValue({ job_id: "j1" });
  api.ejecutar.mockReset().mockImplementation(async (fn: () => Promise<unknown>) => ({ ok: true, datos: await fn() }));
  useToasterStore.getState().limpiar();
  usePlanStore.setState({
    past: [],
    future: [],
    scopeRules: { plantilla_elegida: "pulso" },
    plan: { ...usePlanStore.getState().plan, slides: [] },
    aplicarPlanSugerido: vi.fn(),
  });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

async function montar() {
  // La tarjeta del formato lee el alcance del informe en la dirección: la pestaña vive dentro del router de la app.
  await act(async () => { root.render(<MemoryRouter initialEntries={["/graficos?pestana=plantillas"]}><PestanaPlantillas /></MemoryRouter>); });
  await act(async () => { await Promise.resolve(); });
}

const filaDelMenu = (id: string) => host.querySelector<HTMLButtonElement>(`[data-plantilla="${id}"] button`);
const boton = (texto: string) => Array.from(host.querySelectorAll("button")).find((b) => b.textContent?.trim() === texto);
/** R27: reemplazar pide confirmación; el diálogo vive fuera del host. */
async function reemplazar() {
  await act(async () => { boton("Reemplazar las 52 láminas")?.click(); });
  await act(async () => { Array.from(document.querySelectorAll<HTMLButtonElement>(".plantillas-confirmar-reemplazo button")).find((b) => b.textContent?.trim() === "Reemplazar")?.click(); });
}

describe("pestaña Plantillas: adelanto antes de generar", () => {
  it("elegir una plantilla muestra su adelanto sin leer el cuestionario ni crear láminas", async () => {
    await montar();
    await act(async () => { filaDelMenu("acnur")?.click(); });
    await act(async () => { await Promise.resolve(); });
    expect(usePlanStore.getState().scopeRules.plantilla_elegida).toBe("acnur");
    expect(api.estructura).not.toHaveBeenCalled();
    expect(api.planSugerido).not.toHaveBeenCalled();
    expect(host.querySelector('[aria-label="Estructura de ACNUR general"]')).not.toBeNull();
    expect(host.querySelector('[data-formato-tarjeta="acnur_kobo_cruncher_plus"]')?.textContent).toContain("Formato ACNUR");
    expect(host.textContent).toContain("¿Crear el informe con esta plantilla?");
  });

  it("al entrar no lee: el panel dice qué se sabe de la selección y ofrece el botón, sin cifras en 0", async () => {
    await montar();
    expect(api.estructura).not.toHaveBeenCalled();
    expect(host.querySelector(".pulso-plantillas-lectura")?.textContent).toContain("Secciones y preguntas");
    expect(host.textContent).toContain("Entran todas las preguntas del cuestionario.");
    expect(boton("Ver secciones y preguntas")).toBeDefined();
    expect(host.querySelector('[data-qa-geometry-group="graficos/plantillas-cifras"]')).toBeNull();
  });

  it("pulsar Ver secciones y preguntas lee el cuestionario y las despliega con sus cifras", async () => {
    await montar();
    await act(async () => { boton("Ver secciones y preguntas")?.click(); });
    await act(async () => { await Promise.resolve(); });
    expect(api.estructura).toHaveBeenCalledTimes(1);
    expect(boton("Ver secciones y preguntas")).toBeUndefined();
    expect(host.querySelector('[data-qa-geometry-group="graficos/plantillas-cifras"]')).not.toBeNull();
    expect(host.textContent).toContain("Hogar1 de 1 pregunta");
  });

  it("mientras lee no hay cifras en 0: dice que está leyendo", async () => {
    api.estructura.mockReset().mockReturnValue(new Promise(() => {}));
    await montar();
    await act(async () => { boton("Ver secciones y preguntas")?.click(); });
    expect(host.querySelector('[data-qa-geometry-group="graficos/plantillas-cifras"]')).toBeNull();
    expect(host.textContent).toContain("Leyendo las secciones y preguntas del cuestionario");
  });

  it("volver a una plantilla ya leída la muestra sin releer; otra sin leer pide el botón", async () => {
    await montar();
    await act(async () => { boton("Ver secciones y preguntas")?.click(); });
    await act(async () => { await Promise.resolve(); });
    await act(async () => { filaDelMenu("acnur")?.click(); });
    await act(async () => { await Promise.resolve(); });
    expect(api.estructura).toHaveBeenCalledTimes(1);
    expect(boton("Ver secciones y preguntas")).toBeDefined();
    await act(async () => { filaDelMenu("pulso")?.click(); });
    await act(async () => { await Promise.resolve(); });
    expect(api.estructura).toHaveBeenCalledTimes(1);
    expect(host.textContent).toContain("Hogar1 de 1 pregunta");
  });

  it("la tarjeta del formato lleva el nombre del estudio y la pregunta, la primera que entra; la estructura, sus cifras", async () => {
    await montar();
    await act(async () => { boton("Ver secciones y preguntas")?.click(); });
    await act(async () => { await Promise.resolve(); });
    const adelanto = host.querySelector('[aria-label="Láminas del formato Pulso"]');
    expect(host.querySelector('[aria-label="Estructura de Informe Pulso"]')?.textContent).toContain("1 pregunta");
    expect(adelanto?.textContent).toContain("Estudio");
    expect(adelanto?.textContent).toContain("Tamaño del hogar");
    expect(adelanto?.querySelectorAll("img").length).toBeGreaterThan(0);
  });

  it("confirmar con el botón primario crea las láminas con el plan sugerido", async () => {
    await montar();
    await act(async () => { boton("Crear láminas")?.click(); });
    await act(async () => { await Promise.resolve(); });
    expect(api.planSugerido).toHaveBeenCalledTimes(1);
  });
});

describe("pestaña Plantillas: un informe armado no se reemplaza en silencio", () => {
  const armadas = Array.from({ length: 52 }, (_, i) => ({ id: `a${i}`, tipo: "p_slide_1_grafico", payload: { titulo: `Dimensión ${i}` } }));

  beforeEach(() => {
    usePlanStore.setState({ plan: { ...usePlanStore.getState().plan, slides: armadas } as never });
  });

  it("el aviso dice cuántas láminas tiene el informe y ofrece un informe aparte antes que reemplazar", async () => {
    await montar();
    expect(host.textContent).toContain("El proyecto ya tiene un informe de 52 láminas.");
    expect(boton("Crear informe aparte")).toBeDefined();
    expect(boton("Reemplazar las 52 láminas")).toBeDefined();
    expect(boton("Crear láminas")).toBeUndefined();
  });

  it("el informe aparte genera el PowerPoint con la plantilla y deja las láminas del proyecto", async () => {
    await montar();
    await act(async () => { boton("Crear informe aparte")?.click(); });
    await act(async () => { await Promise.resolve(); });
    expect(api.planSugerido).toHaveBeenCalledTimes(1);
    expect(api.ppt).toHaveBeenCalledTimes(1);
    const [plan] = api.ppt.mock.calls[0];
    expect(plan.slides).toHaveLength(1);
    expect(plan.slides[0].payload.titulo).toBe("Nuevo");
    expect(usePlanStore.getState().aplicarPlanSugerido).not.toHaveBeenCalled();
    expect(usePlanStore.getState().plan.slides).toHaveLength(52);
  });

  it("tras reemplazar, el toast deshace con el historial del plan y vuelven las 52 láminas", async () => {
    usePlanStore.setState({ aplicarPlanSugerido: aplicarReal });
    await montar();
    await reemplazar();
    await act(async () => { await Promise.resolve(); });
    expect(usePlanStore.getState().plan.slides).toHaveLength(1);
    const [aviso] = useToasterStore.getState().toasts;
    expect(aviso?.mensaje).toBe("Informe reemplazado");
    expect(aviso?.detalle).toBe("52 láminas antes, 1 lámina con Informe Pulso.");
    expect(aviso?.accion?.label).toBe("Deshacer");
    act(() => aviso?.accion?.onSelect());
    expect(usePlanStore.getState().plan.slides).toHaveLength(52);
    expect(usePlanStore.getState().plan.slides[0]).toMatchObject({ id: "a0" });
  });

  it("si el informe cambió después del reemplazo, Deshacer no quita esa edición: avisa", async () => {
    usePlanStore.setState({ aplicarPlanSugerido: aplicarReal });
    await montar();
    await reemplazar();
    await act(async () => { await Promise.resolve(); });
    const [aviso] = useToasterStore.getState().toasts;
    act(() => usePlanStore.getState().removeSlide(usePlanStore.getState().plan.slides[0].id));
    act(() => aviso?.accion?.onSelect());
    expect(usePlanStore.getState().plan.slides).toHaveLength(0);
    expect(useToasterStore.getState().toasts[0]?.mensaje).toBe("No se deshizo el reemplazo");
  });

  it("R27: reemplazar es la acción de peligro y no borra nada hasta confirmar", async () => {
    await montar();
    const disparador = boton("Reemplazar las 52 láminas");
    expect(disparador?.className).toMatch(/pulso-button--danger/);
    expect(boton("Crear informe aparte")?.className).toMatch(/pulso-button--primary/);
    await act(async () => { disparador?.click(); });
    expect(document.body.textContent).toContain("Las 52 láminas del informe actual se borran");
    expect(usePlanStore.getState().aplicarPlanSugerido).not.toHaveBeenCalled();
  });

  it("reemplazar sigue disponible y aplica el plan de la plantilla", async () => {
    await montar();
    await reemplazar();
    await act(async () => { await Promise.resolve(); });
    expect(usePlanStore.getState().aplicarPlanSugerido).toHaveBeenCalledTimes(1);
    expect(api.ppt).not.toHaveBeenCalled();
  });
});
