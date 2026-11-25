// @vitest-environment happy-dom
/** La dona y la tabla respetan el orden del formato (`leerFormato(...).orden`), como las barras y la múltiple. */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { bloqueDePrueba, contextoDePrueba, resultadoDePrueba } from "./pruebaDeBloques";
import { arcosDeLaDona, Dona } from "./Dona";
import { Tabla } from "./Tabla";

const r = resultadoDePrueba("frecuencia", 1283, [
  ["1", "Televisión", 0.12, 154, "publicable"],
  ["2", "Redes sociales", 0.31, 398, "publicable"],
  ["3", "Radio", 0.08, 103, "publicable"],
  ["4", "Vecinos", 0.27, 346, "publicable"],
  ["5", "Mensajería", 0.22, 282, "publicable"],
]);

function textos(tipo: "dona" | "tabla", sel: string): string[] {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("div");
  document.body.append(host);
  const raiz = createRoot(host);
  const b = bloqueDePrueba(tipo, { variables: ["P1"] }, { titulo: "Medio", orden: "mayor" });
  const C = tipo === "dona" ? Dona : Tabla;
  act(() => raiz.render(<C bloque={b} carga={{ estado: "listo", resultado: r }} contexto={contextoDePrueba()} resaltado={null} />));
  const t = [...host.querySelectorAll(sel)].map((x) => x.textContent ?? "");
  act(() => raiz.unmount());
  host.remove();
  return t;
}

const ORDEN = ["Redes sociales", "Vecinos", "Mensajería", "Televisión", "Radio"];

it("la dona dibuja sus arcos de mayor a menor y cada opción conserva su color (su posición en el cuestionario)", () => {
  const arcos = arcosDeLaDona(r, "mayor");
  expect(arcos.map((a) => a.celda.etiqueta)).toEqual(ORDEN);
  expect(arcos.map((a) => a.i)).toEqual([1, 3, 4, 0, 2]);
  expect(arcos[1].desde).toBeCloseTo(31, 6);
  const ley = textos("dona", ".tb-dona-ley > li");
  expect(ORDEN.map((e) => ley.findIndex((x) => x.includes(e)))).toEqual([0, 1, 2, 3, 4]);
});

it("la tabla pone sus filas de mayor a menor", () => {
  const filas = textos("tabla", "tbody th");
  expect(filas.slice(0, 5)).toEqual(ORDEN);
});
