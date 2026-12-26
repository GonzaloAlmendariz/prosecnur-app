// @vitest-environment happy-dom
/**
 * Sección Datos montada sobre el store real, con un documento en memoria. La API de
 * guardado no responde (el lote queda programado) y el resolver devuelve una
 * distribución con la regla de partida: todas publicables, sin casos por opción, dos
 * de ellas con menos de 30 casos.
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
          { codigo: "1", etiqueta: "Formal", segmento_codigo: null, segmento_etiqueta: null, valor: 0.5, n: null, denominador: null, estado: "publicable", estado_crudo: null, valor_total: null, diferencia: null },
          { codigo: "2", etiqueta: "Informal", segmento_codigo: null, segmento_etiqueta: null, valor: 0.4852, n: null, denominador: null, estado: "publicable", estado_crudo: null, valor_total: null, diferencia: null },
          { codigo: "98", etiqueta: "No sabe", segmento_codigo: null, segmento_etiqueta: null, valor: 0.0101, n: null, denominador: null, estado: "publicable", estado_crudo: null, valor_total: null, diferencia: null },
          { codigo: "99", etiqueta: "No responde", segmento_codigo: null, segmento_etiqueta: null, valor: 0.0047, n: null, denominador: null, estado: "publicable", estado_crudo: null, valor_total: null, diferencia: null },
        ],
      },
    },
  })),
}));

vi.mock("../../../../api/analitica", async (original) => ({
  ...(await original<typeof import("../../../../api/analitica")>()),
  apiAnaliticaConfigGet: vi.fn(async () => ({
    ok: true,
    config: { uniones_opciones: { laboral: { uniones: [{ etiqueta: "No sabe o no responde", codigos: ["98", "99"] }], otras: { activo: true, umbral: 5, unidad: "porcentaje" } } } },
  })),
  apiAnaliticaDataReview: vi.fn(async () => ({
    ok: true,
    variables: [{ name: "M4", opciones: [{ code: "98", label: "No sabe", count: 13 }, { code: "99", label: "No responde", count: 6 }] }],
  })),
}));

const escala = ["Totalmente en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo", "Totalmente de acuerdo"].map((etiqueta, i) => ({ codigo: String(i + 1), etiqueta }));
const v = (variable: string, extra: Partial<VariableDeFuente>): VariableDeFuente => ({
  variable, etiqueta: variable, tipo: "unica", opciones: [], sirve_como_corte: false, categorias: [], seccion: null,
  seccion_raiz: null, lista: null, ordinal: null, contexto: null, bateria: 1, ...extra,
});
// La base del estudio de prueba es "b": las capas del documento (rótulos, excluidas, agrupaciones, escalas) van bajo ella.
const fuente: FuenteDelTablero = {
  base: "b", bases: ["b"], bases_estudio: [], por_base: {}, casos: { cuentan: 1283, con_peso: 1283 }, ponderado: false, avisos: [],
  variables: [
    v("E2_sex", { etiqueta: "¿Cuál es su sexo?", sirve_como_corte: true, opciones: [{ codigo: "1", etiqueta: "Hombre" }, { codigo: "2", etiqueta: "Mujer" }, { codigo: "3", etiqueta: "Otros" }], categorias: [{ codigo: "1", etiqueta: "Hombre", n: 640, menos_del_minimo: false }, { codigo: "2", etiqueta: "Mujer", n: 641, menos_del_minimo: false }, { codigo: "3", etiqueta: "Otros", n: 2, menos_del_minimo: true }] }),
    v("M4", { etiqueta: "Situación laboral", lista: "laboral", opciones: [{ codigo: "1", etiqueta: "Formal" }, { codigo: "2", etiqueta: "Informal" }, { codigo: "98", etiqueta: "No sabe o no responde" }] }),
    v("A7", { etiqueta: "Huyen por violencia", tipo: "unica", ordinal: false, escala_detectada: true, lista: "acuerdo", opciones: escala }),
    v("A8", { etiqueta: "Vienen por economía", tipo: "unica", ordinal: false, escala_detectada: true, lista: "acuerdo", opciones: escala }),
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
  useTableroStore.setState({ documento: documento(), guardado: documento(), fuente, carga: "listo", cargaDeFuente: "listo", estadoDeGuardado: "guardado", historial: { atras: [], adelante: [] } });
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
  it("pestañas reales en el riel de íconos, con su panel", () => {
    act(() => root.render(<Seccion pestana="preguntas" />));
    // El riel es de íconos (ADR 0042): el nombre de cada pestaña va en su nombre accesible.
    expect(host.querySelector(".pulso-context-tab-rail")).not.toBeNull();
    expect([...host.querySelectorAll('[role="tab"]')].map((t) => t.getAttribute("aria-label"))).toEqual(["Preguntas", "Filtros", "Agrupaciones", "Cifras y bases", "Territorio"]);
    expect(host.querySelector('[role="tabpanel"]')?.getAttribute("aria-labelledby")).toBe("tablero-datos-preguntas");
  });

  it("un estudio sin secciones no lleva la fila de sección, y el rótulo parte del sugerido", () => {
    act(() => root.render(<Seccion pestana="preguntas" />));
    expect(host.querySelector(".tablero-datos-seccion")).toBeNull();
    const campo = host.querySelector<HTMLInputElement>('input[aria-label="Rótulo de ¿Cuál es su sexo?"]')!;
    expect(campo.classList.contains("is-sugerido")).toBe(true);
    expect(campo.value).not.toBe("");
    // Sin tocarlo no se guarda; con Enter se confirma.
    act(() => campo.dispatchEvent(new FocusEvent("blur", { bubbles: true })));
    expect(useTableroStore.getState().documento?.rotulos).toEqual({});
    act(() => campo.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
    expect(useTableroStore.getState().documento?.rotulos.b?.E2_sex).toBe(campo.value);
  });

  it("sacar una pregunta del tablero la pasa a excluidas y deja un paso de deshacer", () => {
    act(() => root.render(<Seccion pestana="preguntas" />));
    act(() => interruptor("Situación laboral")?.click());
    expect(useTableroStore.getState().documento?.excluidas).toEqual({ b: ["M4"] });
    expect(useTableroStore.getState().historial.atras).toHaveLength(1);
  });

  it("Cmd o Ctrl Z deshace y Mayús Cmd o Ctrl Z rehace dentro de Datos, salvo en un campo de texto", () => {
    act(() => root.render(<Seccion pestana="preguntas" />));
    act(() => interruptor("Situación laboral")?.click());
    const tecla = (extra: KeyboardEventInit, objetivo: EventTarget = document.body) =>
      act(() => { objetivo.dispatchEvent(new KeyboardEvent("keydown", { key: "z", metaKey: true, ctrlKey: true, bubbles: true, ...extra })); });
    const campo = host.querySelector<HTMLInputElement>('input[type="search"]')!;
    tecla({}, campo);
    expect(useTableroStore.getState().documento?.excluidas).toEqual({ b: ["M4"] });
    tecla({});
    expect(useTableroStore.getState().documento?.excluidas).toEqual({});
    tecla({ shiftKey: true });
    expect(useTableroStore.getState().documento?.excluidas).toEqual({ b: ["M4"] });
  });

  it("declarar un filtro lo agrega a la barra; la categoría chica se puede elegir y lleva la nota de base pequeña", () => {
    act(() => root.render(<Seccion pestana="filtros" />));
    act(() => interruptor("¿Cuál es su sexo?")?.click());
    expect(useTableroStore.getState().documento?.cortes.variables).toEqual(["E2_sex"]);
    expect(host.textContent).toContain("1 categoría con menos de 30 casos: se muestran con la nota de base pequeña.");
    expect(host.textContent).toContain("2 casos");
    expect(host.textContent).not.toContain("el lector no la puede elegir");
    expect(host.querySelector(".tablero-datos-categoria.is-chica")).toBeNull();
  });

  it("en modo estricto la categoría chica no se puede elegir", () => {
    useTableroStore.setState({ documento: { ...documento(), proteccion: "estricta", cortes: { variables: ["E2_sex"], cruzar_dos: false, formas: {} } } });
    act(() => root.render(<Seccion pestana="filtros" />));
    expect(host.textContent).toContain("1 categoría con menos de 5 casos: el lector no la puede elegir.");
  });

  it("las uniones y Otras respuestas se leen de Analítica y los extremos salen de sus escalas (I3)", async () => {
    await act(async () => root.render(<Seccion pestana="agrupaciones" />));
    const union = host.querySelector(".tablero-datos-union-analitica");
    expect(union?.textContent).toContain("Situación laboral");
    expect(union?.textContent).toContain('No sabe o no responde: "No sabe" y "No responde"');
    // La fuente llega con la unión aplicada (sin el 99): las etiquetas son las del formulario, nunca un código.
    expect(union?.textContent).not.toContain('"99"');
    expect(host.textContent).toMatch(/1\s*pregunta con agrupaciones/);
    expect(union?.textContent).toContain("Otras respuestas: las opciones con menos de 5 %");
    expect(union?.querySelector("a")?.getAttribute("href")).toBe("/analitica?pestana=orden&foco=laboral");
    // Ya no se crean uniones ni "Otros" en el tablero.
    expect(host.textContent).not.toContain("Crear la unión");
    expect(host.textContent).not.toContain("Opciones con pocos casos");
    // La lista "acuerdo" es ordinal en Analítica: sus extremos se ofrecen sin confirmar nada en el Dashboard.
    expect(host.textContent).toContain("De acuerdo o totalmente de acuerdo");
  });

  it("una agrupación que el tablero guardó antes se ve y se puede quitar", async () => {
    const d = documento();
    useTableroStore.setState({ documento: { ...d, agrupaciones: { b: { M4: [{ id: "_otros", etiqueta: "Otras respuestas", codigos: ["98", "99"] }] } } } });
    await act(async () => root.render(<Seccion pestana="agrupaciones" />));
    expect(host.textContent).toContain("Agrupaciones guardadas en el tablero");
    const quitar = host.querySelector<HTMLButtonElement>('[aria-label="Quitar Otras respuestas de Situación laboral"]');
    expect(quitar).not.toBeNull();
    act(() => quitar?.click());
    expect(useTableroStore.getState().documento?.agrupaciones.b?.M4 ?? []).toEqual([]);
    expect(host.textContent).not.toContain("Agrupaciones guardadas en el tablero");
  });

  it("Preguntas muestra las escalas de Analítica, una fila por lista y sin interruptor propio", async () => {
    act(() => root.render(<Seccion pestana="preguntas" />));
    const escalas = [...host.querySelectorAll(".tablero-datos-escala-fila")];
    expect(escalas).toHaveLength(1);
    expect(escalas[0].textContent).toContain("2 preguntas");
    expect(escalas[0].querySelector('[role="switch"]')).toBeNull();
    expect(host.textContent).toContain("Cambiar en Analítica");
    await act(async () => root.render(<Seccion pestana="agrupaciones" />));
    expect(host.textContent).toContain("en 2 preguntas");
  });

  it("Cifras y bases explica la base pequeña con una categoría real; el número de casos se decide en la Barra del lector (I4)", () => {
    act(() => root.render(<Seccion pestana="minimo" />));
    expect(host.textContent).not.toContain("Mostrar el número de casos");
    expect(host.textContent).toContain("menos de 30 casos");
    expect(host.textContent).toContain("por ejemplo, Otros (¿Cuál es su sexo?) tiene 2 casos.");
    // Cada categoría de base pequeña, con su pregunta y sus casos de R.
    expect(host.querySelector(".tablero-datos-chica")?.textContent).toContain("2 casos");
    expect(host.textContent).not.toContain("Sin cifra");
  });

  it("un documento en modo estricto lo dice y conserva la tabla de reglas", () => {
    useTableroStore.setState({ documento: { ...documento(), proteccion: "estricta" } });
    act(() => root.render(<Seccion pestana="minimo" />));
    expect(host.textContent).toContain("Este tablero oculta las cifras con pocos casos.");
    expect(host.textContent).toContain("¿Cuál es su sexo?: Otros, menos de 5 casos");
    expect(host.textContent).toContain("¿Cuál es su sexo?: Hombre, 640 casos");
    expect(host.textContent).not.toContain("Mostrar el número de casos");
  });
});
