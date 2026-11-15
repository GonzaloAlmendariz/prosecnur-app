// @vitest-environment happy-dom
// X10 (5): la variable de `?foco=` queda a la vista en "Variables de la base",
// con la misma regla que la lista de Frecuencias (tablas/llevarALaVista.ts).
import { act, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { DataReviewVariable } from "../../../api/analitica";
import type { DataReviewSectionGroup } from "./borradorDeEtiquetas";
import { PanelDeVariables, type PanelDeVariablesProps } from "./PanelDeVariables";

function variable(name: string): DataReviewVariable {
  return {
    name, tipo_xlsform: "select_one sexo", seccion: "", included: true, label_actual: `Etiqueta de ${name}`,
    label_original: `Etiqueta de ${name}`, n_non_missing: 110, n_missing: 5, opciones: [{ code: "1", label: "Sí", count: 110 }],
  };
}

const GRUPOS: DataReviewSectionGroup[] = [
  { id: "a", name: "General", hidden: false, synthetic: false, variables: Array.from({ length: 40 }, (_, i) => variable(`v${i}`)) },
];

let host: HTMLDivElement;
let root: Root;
const llamadas: Array<{ texto: string; opciones: unknown }> = [];

function panel(elegida: string | null, extra: Partial<PanelDeVariablesProps> = {}) {
  const props: PanelDeVariablesProps = {
    grupos: GRUPOS,
    total: 40,
    filtro: "todas",
    consulta: "",
    estadoDe: () => ({ incluida: true, porConfirmar: false }),
    etiquetaDe: (v) => v.label_actual,
    detallesDe: () => 0,
    repartidas: new Set(),
    baseComun: 115,
    elegida,
    cargando: false,
    pie: null,
    onFiltro: () => {},
    onBuscar: () => {},
    onIncluir: () => {},
    onIncluirSeccion: () => {},
    onRenombrarSeccion: () => {},
    onOcultarSeccion: () => {},
    onElegir: () => {},
    onRecargar: () => {},
    ...extra,
  };
  return <PanelDeVariables {...props} />;
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  llamadas.length = 0;
  vi.spyOn(HTMLElement.prototype, "scrollIntoView").mockImplementation(function (this: HTMLElement, opciones?: boolean | ScrollIntoViewOptions) {
    llamadas.push({ texto: this.querySelector("code")?.textContent ?? "", opciones });
  });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

describe("la variable en foco a la vista en Variables", () => {
  it("al montar lleva a la vista la variable de foco, sin animar, y la marca como actual", () => {
    act(() => root.render(panel("v35")));
    expect(llamadas).toEqual([{ texto: "v35", opciones: { block: "nearest", inline: "nearest", behavior: "auto" } }]);
    expect(host.querySelectorAll('[aria-current="true"]')).toHaveLength(1);
  });

  it("si la lista llega después del foco, la lleva a la vista al llegar", () => {
    act(() => root.render(panel("v35", { grupos: [], total: 0, cargando: true })));
    expect(llamadas).toHaveLength(0);
    act(() => root.render(panel("v35")));
    expect(llamadas.map((l) => l.texto)).toEqual(["v35"]);
  });

  it("al elegir otra se desplaza suave; buscar no mueve la lista", () => {
    act(() => root.render(panel("v2")));
    // Elegir otra es un gesto (un clic en la fila): termina la llegada.
    window.dispatchEvent(new Event("pointerdown"));
    act(() => root.render(panel("v30")));
    expect(llamadas.at(-1)).toMatchObject({ texto: "v30", opciones: { behavior: "smooth" } });
    const antes = llamadas.length;
    act(() => root.render(panel("v30", { consulta: "v3" })));
    expect(llamadas).toHaveLength(antes);
  });

  it("si la lista cambia de alto al llegar, la vuelve a llevar a la vista hasta que la persona la toca", () => {
    const callbacks: Array<() => void> = [];
    class ObservadorFalso {
      constructor(cb: () => void) { callbacks.push(cb); }
      observe() {}
      disconnect() {}
    }
    vi.stubGlobal("ResizeObserver", ObservadorFalso);
    act(() => root.render(panel("v35")));
    expect(llamadas).toHaveLength(1);
    // Se abre el inspector, la lista se angosta y crece: vuelve a dejarla a la vista, sin animar.
    callbacks.forEach((cb) => cb());
    expect(llamadas).toHaveLength(2);
    expect(llamadas[1]).toEqual({ texto: "v35", opciones: { block: "nearest", inline: "nearest", behavior: "auto" } });
    // Tras el primer gesto, un cambio de alto ya no mueve la lista.
    window.dispatchEvent(new Event("wheel"));
    callbacks.forEach((cb) => cb());
    expect(llamadas).toHaveLength(2);
    vi.unstubAllGlobals();
  });

  it("si las secciones se reordenan al llegar, la vuelve a llevar a la vista", async () => {
    act(() => root.render(panel("v35")));
    expect(llamadas).toHaveLength(1);
    const otroOrden: DataReviewSectionGroup[] = [
      { id: "b", name: "Otra", hidden: false, synthetic: false, variables: [variable("w1"), variable("w2")] },
      ...GRUPOS,
    ];
    act(() => root.render(panel("v35", { grupos: otroOrden, total: 42 })));
    await act(async () => { await Promise.resolve(); });
    expect(llamadas.length).toBeGreaterThan(1);
    expect(llamadas.at(-1)).toEqual({ texto: "v35", opciones: { block: "nearest", inline: "nearest", behavior: "auto" } });
  });

  it("en modo estricto (montar, desmontar y volver a montar) sigue atento al reordenamiento", async () => {
    act(() => root.render(<StrictMode>{panel("v35")}</StrictMode>));
    const antes = llamadas.length;
    const otroOrden: DataReviewSectionGroup[] = [
      { id: "b", name: "Otra", hidden: false, synthetic: false, variables: [variable("w1")] },
      ...GRUPOS,
    ];
    act(() => root.render(<StrictMode>{panel("v35", { grupos: otroOrden, total: 41 })}</StrictMode>));
    await act(async () => { await Promise.resolve(); });
    expect(llamadas.length).toBeGreaterThan(antes);
    expect(llamadas.at(-1)?.opciones).toMatchObject({ behavior: "auto" });
  });

  it("sin foco no mueve nada", () => {
    act(() => root.render(panel(null)));
    expect(llamadas).toHaveLength(0);
  });
});
