import { describe, expect, it } from "vitest";

import { paginaDeLaEscena, paginasDelRecorrido } from "./paginasDelRecorrido";
import { escenaEnElTablero } from "./desdeLaEscena";

const t = {
  paginas: [
    { id: "resumen", nombre: "Resumen", bloques: [{ id: "b1" }, { id: "b2" }] },
    { id: "gestion", nombre: "Gestión", bloques: [{ id: "b3" }] },
  ],
  cortes: { variables: [], cruzar_dos: false },
} as never;

const escena = (clase: string | null, pagina: string | null, bloques: string[], principal: string | null = null) =>
  ({ id: "p", pagina: null, foco: null, escena: { clase, encuadre: { pagina, principal, bloques: bloques.map((bloque) => ({ bloque })) } } }) as never;

describe("páginas del tablero que muestra un recorrido", () => {
  it("una escena de clase no encuadra páginas aunque guarde una", () => {
    expect(paginaDeLaEscena(t, escena("portada", "resumen", []))).toBeNull();
    expect(escenaEnElTablero(t, escena("portada", "resumen", []))).toBeNull();
  });

  it("toma la página del encuadre o la de su principal", () => {
    expect(paginaDeLaEscena(t, escena(null, "gestion", ["b3"]))?.id).toBe("gestion");
    expect(paginaDeLaEscena(t, escena(null, null, ["b2"], "b2"))?.id).toBe("resumen");
  });

  it("lista cada página una vez, en el orden en que aparece", () => {
    const r = { pasos: [escena("portada", "resumen", []), escena(null, "gestion", ["b3"]), escena(null, "resumen", ["b1"]), escena(null, "gestion", ["b3"])] };
    expect(paginasDelRecorrido(t, r as never)).toEqual(["Gestión", "Resumen"]);
  });

  it("al ver en Diseño elige el principal y si no el primero del encuadre", () => {
    expect(escenaEnElTablero(t, escena(null, "resumen", ["b1", "b2"], "b2"))).toEqual({ pagina: "resumen", bloque: "b2" });
    expect(escenaEnElTablero(t, escena(null, "resumen", ["b1", "b2"]))).toEqual({ pagina: "resumen", bloque: "b1" });
  });
});
