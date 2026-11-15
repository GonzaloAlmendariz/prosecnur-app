// @vitest-environment happy-dom
// H7 de la oleada 5: a 1024 el lateral de Variables medía 600 px con una variable de opciones y
// 430 con una numérica. Su contenido cambia con cada fila elegida: el marco ocupa la ventana.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { DataReviewVariable } from "../../../api/analitica";
import { DetalleDeVariable, type InspectorDeVariableProps } from "./InspectorDeVariable";

const variable: DataReviewVariable = {
  name: "HHH01_age", tipo_xlsform: "integer", seccion: "", included: true,
  label_actual: "Edad", label_original: "Edad", n_non_missing: 413, n_missing: 0, opciones: [],
};

const props: InspectorDeVariableProps = {
  variable, etiqueta: "Edad", etiquetaDeOpcion: () => "", editables: false, incluida: true, bloqueada: false,
  repartida: false, seccion: null, secciones: [], hayCambios: false, pendientes: 0,
  onEtiqueta: () => {}, onEtiquetaDeOpcion: () => {}, onSeccion: () => {}, onRestaurar: () => {}, onConfirmar: () => {}, onCerrar: () => {},
};

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("lateral de Variables con ventana angosta", () => {
  it("ocupa el alto de la ventana y no el de su contenido", () => {
    act(() => root.render(<DetalleDeVariable angosta {...props} />));
    const lateral = document.body.querySelector(".datos-lateral");
    expect(lateral).not.toBeNull();
    expect(lateral?.classList.contains("pulso-sideover")).toBe(true);
    expect(lateral?.classList.contains("pulso-sideover--contenido")).toBe(false);
  });
});
