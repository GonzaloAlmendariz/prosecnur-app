// @vitest-environment happy-dom
/**
 * H2 (plan de maquetas de Cálculo de muestra, 2026-11-13). Tras "Reiniciar
 * como" desde el aterrizaje, mientras el backend no responde a iniciar-estudio
 * la página se dibujaba con el escenario viejo: el aviso "Alinear con la
 * ficha" reaparecía, y pulsarlo dejaba la vista en "Volver al escenario" al
 * llegar el estudio nuevo. Además, el botón seguía activo y un segundo clic
 * lanzaba otro iniciar-estudio en paralelo.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CalcMuestraEstudio, CalcMuestraState } from "../../../api/calcMuestra";
import type { PlannerModos } from "../../../api/planner";

type RespuestaIniciar = { ok: true; estudio: CalcMuestraEstudio; state?: CalcMuestraState };

const iniciarEstudio = vi.fn<(tipo: string, variante?: string) => Promise<RespuestaIniciar>>();
let resolverIniciar: (r: RespuestaIniciar) => void = () => undefined;

function estudioViejo(base: CalcMuestraEstudio): CalcMuestraEstudio {
  return {
    ...base,
    macro_familia: "encuesta_estudiantes",
    componentes: [
      { ...((base.componentes[0] ?? {}) as CalcMuestraEstudio["componentes"][number]), id: "c1", actor: "Estudiantes", actor_id: "estudiantes" },
      { ...((base.componentes[0] ?? {}) as CalcMuestraEstudio["componentes"][number]), id: "c2", actor: "Aulas", actor_id: "aulas" },
    ],
  };
}

vi.mock("../../../api/client", async (original) => {
  const real = await original<typeof import("../../../api/client")>();
  const { defaultComponente } = await import("../sharedCore");
  const base: CalcMuestraEstudio = {
    ...real.DEFAULT_CALC_MUESTRA_ESTUDIO,
    componentes: [defaultComponente({ actor: "Estudiantes", actor_id: "estudiantes" })],
  };
  const viejo = estudioViejo(base);
  const estado = (): CalcMuestraState => ({
    estudio: { ...viejo, workspace: { ...(viejo.workspace ?? {}), frame_mode: "opinion_universitaria" } as CalcMuestraEstudio["workspace"] },
  } as CalcMuestraState);
  return {
    ...real,
    apiCalcMuestraState: () => Promise.resolve(estado()),
    apiCalcMuestraEstudioPut: () => Promise.resolve({ ok: true }),
    apiCalcMuestraIniciarEstudio: (tipo: string, variante?: string) => iniciarEstudio(tipo, variante),
  };
});

const modos: PlannerModos = {
  perfiles: ["telefonico"],
  calc: { modo: "marco-disponible", perfil: "telefonico", macroFamilia: "estudio_propio", delCliente: [] },
  monitoreo: { modos: [], familias: [], modo: null, familia: null },
  material: { campanas: [], proposito: null, pendientes: [] },
  hojasRuta: { aplica: false, modo: null },
  territorial: { seleccion: null },
  aulas: { conMarco: false },
  origen: "declarado",
  revision: 1,
};

vi.mock("../../../api/planner", async (original) => ({
  ...(await original<typeof import("../../../api/planner")>()),
  apiPlannerModos: () => Promise.resolve(modos),
}));

const { default: CalcMuestraPage } = await import("../CalcMuestraPage");
const { useCalcMuestraStore } = await import("../store");

let host: HTMLDivElement;
let root: Root;

const esperar = async (cond: () => boolean, intentos = 60) => {
  for (let i = 0; i < intentos && !cond(); i += 1) {
    await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
  }
};
const botones = () => Array.from(host.querySelectorAll<HTMLButtonElement>("button"));
const boton = (texto: string) => botones().find((b) => (b.textContent ?? "").trim() === texto) ?? null;
const pulsar = async (b: HTMLButtonElement) => { await act(async () => { b.click(); }); };
const hayAviso = () => host.querySelector("[data-qa-diferencia-tipo]") !== null;
const REINICIAR = 'Reiniciar como "Muestra general"';

function almacen(): Storage {
  const datos = new Map<string, string>();
  return {
    get length() { return datos.size; },
    clear: () => datos.clear(),
    getItem: (k) => datos.get(k) ?? null,
    key: (i) => Array.from(datos.keys())[i] ?? null,
    removeItem: (k) => { datos.delete(k); },
    setItem: (k, v) => { datos.set(k, String(v)); },
  };
}

beforeEach(() => {
  vi.stubGlobal("localStorage", almacen());
  vi.stubGlobal("sessionStorage", almacen());
  // Sin red: lo que la página pida fuera de los mocks falla en el acto.
  vi.stubGlobal("fetch", () => Promise.reject(new Error("sin red en el test")));
  // Movimiento reducido: sin las animaciones de entrada de PageFrame, que happy-dom cancela con un rechazo.
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("reduce"), media: query, onchange: null,
    addEventListener: () => undefined, removeEventListener: () => undefined,
    addListener: () => undefined, removeListener: () => undefined, dispatchEvent: () => false,
  }));
  iniciarEstudio.mockReset();
  iniciarEstudio.mockImplementation(() => new Promise<RespuestaIniciar>((res) => { resolverIniciar = res; }));
  useCalcMuestraStore.setState({ hydrated: false });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

describe("Reiniciar como desde el aterrizaje", () => {
  it("no reabre el aviso mientras espera, no lanza dos reinicios y entra directo al modo nuevo", async () => {
    await act(async () => {
      root.render(<MemoryRouter initialEntries={["/calc-muestra"]}><CalcMuestraPage /></MemoryRouter>);
    });
    await esperar(() => boton("Alinear con la ficha") !== null);
    const alinear = boton("Alinear con la ficha");
    expect(alinear).not.toBeNull();
    await pulsar(alinear as HTMLButtonElement);

    await esperar(() => boton(REINICIAR) !== null);
    const reiniciar = boton(REINICIAR);
    expect(reiniciar).not.toBeNull();
    await pulsar(reiniciar as HTMLButtonElement);
    expect(iniciarEstudio).toHaveBeenCalledTimes(1);

    // Con la respuesta pendiente: ni el aviso ni su botón.
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    expect(hayAviso()).toBe(false);
    expect(boton("Alinear con la ficha")).toBeNull();

    // Un segundo clic durante la espera no lanza otro reinicio.
    const otra = boton(REINICIAR);
    if (otra) await pulsar(otra);
    expect(iniciarEstudio).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolverIniciar({
        ok: true,
        estudio: { ...useCalcMuestraStore.getState().estudio, macro_familia: "estudio_propio", componentes: [], workspace: { frame_mode: "opinion_universitaria" } as CalcMuestraEstudio["workspace"] },
        state: {} as CalcMuestraState,
      });
    });
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    expect(hayAviso()).toBe(false);
    expect(boton("Volver al escenario")).toBeNull();
    expect(useCalcMuestraStore.getState().estudio.workspace?.frame_mode).toBe("marco_disponible");
  });
});
