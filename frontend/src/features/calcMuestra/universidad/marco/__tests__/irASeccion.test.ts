// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";

import { irA } from "../RecorridoFacultad";

/**
 * "Se decide en …" lleva la vista y también el foco (verificador, ronda 2): sin
 * el foco, quien navega con teclado o lector se queda en el botón.
 */
describe("ir a la sección donde se decide un paso", () => {
  it("enfoca la sección destino sin meterla en el orden de tabulación", () => {
    const seccion = document.createElement("section");
    seccion.id = "cmv2-chfp-reglas-comunes";
    seccion.scrollIntoView = () => {};
    document.body.appendChild(seccion);
    irA("cmv2-chfp-reglas-comunes");
    expect(document.activeElement).toBe(seccion);
    expect(seccion.getAttribute("tabindex")).toBe("-1");
  });
});
