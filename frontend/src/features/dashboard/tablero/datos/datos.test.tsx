// @vitest-environment happy-dom
/**
 * Sección Datos montada sobre el store real, con un documento en memoria. La API de
 * guardado no responde (el lote queda programado) y el resolver devuelve una
 * distribución con dos opciones ocultas.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useTableroStore } from "../estado/useTableroStore";
import { tableroVacio } from "../modelo/normalizar";
import type { FuenteDelTablero, Tablero, VariableDeFuente } from "../modelo/tipos";
import { SeccionDatos, type PestanaDatos } from "./SeccionDatos";

vi.mock("../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../api/dashboardTablero")>()),
  apiTableroGuardar: vi.fn(() => new Promise(() => undefined)),
  apiTableroResolver: vi.fn(async () => ({
    revision: 1,
    resultados: {},
    consultas: {
      M4: {
        medida: "frecuencia", variables: ["M4"], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario",
        proporciones_suman_uno: true, base: 1283, avisos: [], partes: [],
        celdas: [
          { codigo: "1", etiqueta: "Formal", segmento_codigo: null, segmento_etiqueta: null, valor: 0.5, n: 640, denominador: 1283, estado: "publicable", estado_crudo: null, valor_total: null, diferencia: null },
          { codigo: "98", etiqueta: "No sabe", segmento_codigo: null, segmento_etiqueta: null, valor: null, n: null, denominador: null, estado: "suprimida", estado_crudo: null, valor_total: null, diferencia: null },
          { codigo: "99", etiqueta: "No responde", segmento_codigo: null, segmento_etiqueta: null, valor: null, n: null, denominador: null, estado: "suprimida", estado_crudo: null, valor_total: null, diferencia: null },
        ],
      },
    },
  })),
}));

const escala = ["Totalmente en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo", "Totalmente de acuerdo"].map((etiqueta, i) => ({ codigo: String(i + 1), etiqueta }));
const v = (variable: string, extra: Partial<VariableDeFuente>): VariableDeFuente => ({
  variable, etiqueta: variable, tipo: "unica", opciones: [], sirve_como_corte: false, categorias: [], seccion: null,
  seccion_raiz: null, lista: null, ordinal: null, contexto: null, bateria: 1, ...extra,
});
const fuente: FuenteDelTablero = {
  base: "b", bases: ["b"], casos: { cuentan: 1283, con_peso: 1283 }, ponderado: false, avisos: [],
  variables: [
    v("E2_sex", { etiqueta: "¿Cuál es su sexo?", sirve_como_corte: true, opciones: [{ codigo: "1", etiqueta: "Hombre" }, { codigo: "2", etiqueta: "Mujer" }, { codigo: "3", etiqueta: "Otros" }], categorias: [{ codigo: "1", etiqueta: "Hombre", n: 640, menos_del_minimo: false }, { codigo: "2", etiqueta: "Mujer", n: 641, menos_del_minimo: false }, { codigo: "3", etiqueta: "Otros", n: 2, menos_del_minimo: true }] }),
    v("M4", { etiqueta: "Situación laboral", opciones: [{ codigo: "1", etiqueta: "Formal" }, { codigo: "98", etiqueta: "No sabe" }, { codigo: "99", etiqueta: "No responde" }] }),
    v("A7", { etiqueta: "Huyen por violencia", tipo: "escala", ordinal: true, lista: "acuerdo", opciones: escala }),
  ],
};
const documento = (): Tablero => ({ ...tableroVacio(), revision: 1 });

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  useTableroStore.setState({ documento: documento(), guardado: documento(), fuente, carga: "listo", cargaDeFuente: "listo", estadoDeGuardado: "guardado" });
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function Seccion({ pestana }: { pestana: PestanaDatos }) {
  const doc = useTableroStore((s) => s.documento)!;
  return <SeccionDatos tablero={doc} fuente={fuente} cargandoFuente={false} errorDeFuente={null} pestana={pestana} onPestana={() => undefined} />;
}

const interruptor = (nombre: string) =>
  [...host.querySelectorAll<HTMLButtonElement>('[role="switch"]')].find((b) => (b.getAttribute("aria-label") ?? b.closest("label, div")?.textContent ?? "").includes(nombre));

describe("sección Datos", () => {
  it("cuatro pestañas reales, con su panel", () => {
    act(() => root.render(<Seccion pestana="preguntas" />));
    expect([...host.querySelectorAll('[role="tab"]')].map((t) => t.textContent)).toEqual(["Preguntas", "Filtros", "Agrupaciones", "Mínimo de casos"]);
    expect(host.querySelector('[role="tabpanel"]')?.getAttribute("aria-labelledby")).toBe("tablero-datos-preguntas");
  });

  it("sacar una pregunta del tablero la pasa a excluidas y deja un paso de deshacer", () => {
    act(() => root.render(<Seccion pestana="preguntas" />));
    act(() => interruptor("Situación laboral")?.click());
    expect(useTableroStore.getState().documento?.excluidas).toEqual(["M4"]);
    expect(useTableroStore.getState().historial.atras).toHaveLength(1);
  });

  it("Cmd o Ctrl Z deshace y Mayús Cmd o Ctrl Z rehace dentro de Datos, salvo en un campo de texto", () => {
    act(() => root.render(<Seccion pestana="preguntas" />));
    act(() => interruptor("Situación laboral")?.click());
    const tecla = (extra: KeyboardEventInit, objetivo: EventTarget = document.body) =>
      act(() => { objetivo.dispatchEvent(new KeyboardEvent("keydown", { key: "z", metaKey: true, ctrlKey: true, bubbles: true, ...extra })); });
    const campo = host.querySelector<HTMLInputElement>('input[type="search"]')!;
    tecla({}, campo);
    expect(useTableroStore.getState().documento?.excluidas).toEqual(["M4"]);
    tecla({});
    expect(useTableroStore.getState().documento?.excluidas).toEqual([]);
    tecla({ shiftKey: true });
    expect(useTableroStore.getState().documento?.excluidas).toEqual(["M4"]);
  });

  it("declarar un filtro lo agrega a la barra y avisa la categoría con menos de 5 casos", () => {
    act(() => root.render(<Seccion pestana="filtros" />));
    act(() => interruptor("¿Cuál es su sexo?")?.click());
    expect(useTableroStore.getState().documento?.cortes.variables).toEqual(["E2_sex"]);
    expect(host.textContent).toContain("1 categoría con menos de 5 casos");
  });

  it("Otros junta las opciones ocultas por código y los extremos solo se ofrecen en la escala", async () => {
    await act(async () => root.render(<Seccion pestana="agrupaciones" />));
    expect(host.textContent).toContain('Une "No sabe" y "No responde" en "Otros"');
    expect(host.textContent).toContain("De acuerdo o totalmente de acuerdo");
    act(() => interruptor("Situación laboral")?.click());
    expect(useTableroStore.getState().documento?.agrupaciones.M4).toEqual([{ id: "_otros", etiqueta: "Otros", codigos: ["98", "99"] }]);
  });

  it("el mínimo de casos se explica con categorías reales del estudio", () => {
    act(() => root.render(<Seccion pestana="minimo" />));
    expect(host.textContent).toContain("¿Cuál es su sexo?: Otros, menos de 5 casos");
    expect(host.textContent).toContain("¿Cuál es su sexo?: Hombre, 640 casos");
  });
});
