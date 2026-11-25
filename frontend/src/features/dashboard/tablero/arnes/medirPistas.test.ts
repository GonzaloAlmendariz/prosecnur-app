// @vitest-environment happy-dom
/** `pista_sin_alto` (2026-11-25): una pista de barras con ancho y sin alto es un gráfico sin barras. */
import { afterEach, expect, it } from "vitest";
import { pistasSinAlto } from "./medir";

afterEach(() => {
  document.body.innerHTML = "";
});

function pista(clase: string, ancho: number, alto: number): HTMLElement {
  const el = document.createElement("span");
  el.className = clase;
  el.getBoundingClientRect = () => ({ x: 0, y: 0, left: 0, top: 0, right: ancho, bottom: alto, width: ancho, height: alto, toJSON: () => ({}) }) as DOMRect;
  document.body.append(el);
  return el;
}

it("una pista apilada de 0 px de alto se reporta; una con alto o una vacía, no", () => {
  pista("tb-escala-pista is-apilada tb-tramos", 480, 0);
  pista("tb-escala-pista is-apilada tb-tramos", 480, 22);
  pista("tb-escala-pista is-vacia", 480, 0);
  expect(pistasSinAlto(document.body)).toEqual(["tb-escala-pista de 480 por 0 px"]);
});
