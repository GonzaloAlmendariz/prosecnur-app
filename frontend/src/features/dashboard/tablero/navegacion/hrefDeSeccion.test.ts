import { describe, expect, it } from "vitest";

import { hrefDeSeccion } from "./hrefDeSeccion";

describe("dirección de una sección del tablero", () => {
  it("ir a Datos descarta la Vista previa, el filtro y el foco", () => {
    expect(hrefDeSeccion("/tablero?seccion=datos&vista=previa&filtro=sexo%3A2&foco=b_1", "datos", "p_1")).toBe("/tablero?seccion=datos");
  });

  it("volver a Diseño abre la última página que se vio", () => {
    expect(hrefDeSeccion("/tablero?seccion=diseno", "diseno", "p_actitudes")).toBe("/tablero?seccion=diseno&pestana=p_actitudes");
  });

  it("sin página recordada, Diseño abre la primera (sin pestana)", () => {
    expect(hrefDeSeccion("/tablero?seccion=diseno&vista=previa", "diseno", null)).toBe("/tablero?seccion=diseno");
  });

  it("una ruta sin query queda igual", () => {
    expect(hrefDeSeccion("/tablero", "recorridos", "p_1")).toBe("/tablero");
  });
});
