// @vitest-environment happy-dom
/**
 * Relevos de Analítica › Datos:
 * - la lista funde su cuerpo al cambiar el filtro discreto (data-cambio) y no al escribir en el buscador;
 * - el inspector no reanima su panel al pasar de "con selección" a vacío: solo funde su cuerpo.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { DataReviewVariable } from "../../../api/analitica";
import type { DataReviewSectionGroup } from "./borradorDeEtiquetas";
import { InspectorDeVariable, type InspectorDeVariableProps } from "./InspectorDeVariable";
import type { FiltroDeVariables } from "./modeloDeVariables";
import { PanelDeVariables, type PanelDeVariablesProps } from "./PanelDeVariables";

function variable(name: string): DataReviewVariable {
  return {
    name, tipo_xlsform: "select_one sexo", seccion: "", included: true, label_actual: `Etiqueta de ${name}`,
    label_original: `Etiqueta de ${name}`, n_non_missing: 110, n_missing: 5, opciones: [{ code: "1", label: "Sí", count: 110 }],
  };
}

const GRUPOS: DataReviewSectionGroup[] = [
  { id: "a", name: "Satisfacción", hidden: false, synthetic: false, variables: [variable("p12"), variable("p13")] },
];

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function lista(filtro: FiltroDeVariables, consulta = "") {
  const props: PanelDeVariablesProps = {
    grupos: GRUPOS, total: 2, filtro, consulta,
    estadoDe: () => ({ incluida: true, porConfirmar: false }),
    etiquetaDe: (v) => v.label_actual, detallesDe: () => 0, repartidas: new Set(), baseComun: 115,
    elegida: null, cargando: false, pie: null,
    onFiltro: () => {}, onBuscar: () => {}, onIncluir: () => {}, onIncluirSeccion: () => {},
    onRenombrarSeccion: () => {}, onOcultarSeccion: () => {}, onElegir: () => {}, onRecargar: () => {},
  };
  act(() => { root.render(<PanelDeVariables {...props} />); });
}

function inspector(v: DataReviewVariable | null) {
  const props: InspectorDeVariableProps = {
    variable: v, etiqueta: v?.label_actual ?? "", etiquetaDeOpcion: () => "Sí", editables: true, incluida: true,
    bloqueada: false, repartida: false, seccion: null, secciones: [], hayCambios: false, pendientes: 0,
    onEtiqueta: () => {}, onEtiquetaDeOpcion: () => {}, onSeccion: () => {}, onRestaurar: () => {},
    onConfirmar: () => {}, onCerrar: () => {},
  };
  act(() => { root.render(<InspectorDeVariable {...props} />); });
}

const tabla = () => host.querySelector(".datos-tabla");

describe("Analítica › Datos, relevo de la lista", () => {
  it("el primer render no anima, otro filtro alterna la fase y el buscador no la mueve", () => {
    lista("todas");
    expect(tabla()?.getAttribute("data-cambio")).toBeNull();
    lista("incluidas");
    const primera = tabla()?.getAttribute("data-cambio");
    expect(primera).toMatch(/^[ab]$/);
    lista("incluidas", "p1");
    lista("incluidas", "p12");
    expect(tabla()?.getAttribute("data-cambio")).toBe(primera);
    lista("excluidas", "p12");
    expect(tabla()?.getAttribute("data-cambio")).not.toBe(primera);
  });
});

describe("Analítica › Datos, inspector al cerrar la selección", () => {
  it("el panel conserva su gesto de entrada al quedar vacío y solo funde el cuerpo", () => {
    inspector(variable("p12"));
    const panel = host.querySelector("[data-entra]");
    expect(panel?.getAttribute("data-entra")).toBe("lado");
    inspector(null);
    // Mismo nodo y mismo gesto: cambiarlo reiniciaba la animación del panel entero.
    expect(host.querySelector("[data-entra]")).toBe(panel);
    expect(panel?.getAttribute("data-entra")).toBe("lado");
    expect(host.querySelector(".datos-inspector")?.getAttribute("data-cambio")).toMatch(/^[ab]$/);
  });

  it("un panel que nace vacío conserva su gesto al elegir una variable", () => {
    inspector(null);
    const panel = host.querySelector("[data-entra]");
    const gesto = panel?.getAttribute("data-entra");
    inspector(variable("p12"));
    expect(host.querySelector("[data-entra]")).toBe(panel);
    expect(panel?.getAttribute("data-entra")).toBe(gesto);
  });
});
