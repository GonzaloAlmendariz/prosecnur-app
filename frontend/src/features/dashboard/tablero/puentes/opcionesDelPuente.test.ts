import { describe, expect, it } from "vitest";

import { recorridosParaAbrir, textoDeGrabar, textoDePresentar } from "./opcionesDelPuente";
import { direccionDeRecorridos } from "./direcciones";

const paso = (id: string) => ({ id }) as never;
const doc = {
  recorridos: [
    { id: "r1", nombre: "Resumen ejecutivo", pasos: [paso("e1"), paso("e2"), paso("e3")] },
    { id: "r2", nombre: "  ", pasos: [paso("e4")] },
  ],
} as never;

describe("puerta de Diseño a Recorridos", () => {
  it("nombra lo que se graba por el número de bloques", () => {
    expect(textoDeGrabar(0)).toBe("Grabar esta vista como escena");
    expect(textoDeGrabar(1)).toBe("Grabar este bloque como escena");
    expect(textoDeGrabar(3)).toBe("Grabar estos 3 bloques como escena");
  });

  it("presenta desde la escena del bloque o dice por qué no se puede", () => {
    expect(textoDePresentar(doc, { recorrido: "r1", escena: "e1", porBloque: false })).toEqual({ texto: "Presentar Resumen ejecutivo" });
    expect(textoDePresentar(doc, { recorrido: "r1", escena: "e3", porBloque: false }).texto).toBe("Presentar Resumen ejecutivo desde la escena 3");
    expect(textoDePresentar(doc, { recorrido: "r1", escena: "e1", porBloque: true }).texto).toBe("Presentar Resumen ejecutivo desde la escena 1");
    expect(textoDePresentar(doc, null)).toEqual({ texto: "Presentar", causa: "Todavía no hay escenas que presentar" });
  });

  it("lista los recorridos con su número de escenas, también sin nombre", () => {
    expect(recorridosParaAbrir(doc)).toEqual([
      { id: "r1", texto: "Resumen ejecutivo (3 escenas)" },
      { id: "r2", texto: "Recorrido sin nombre (1 escena)" },
    ]);
  });

  it("abre un recorrido o, sin id, la galería de recorridos listos", () => {
    expect(direccionDeRecorridos("r1")).toBe("/tablero?seccion=recorridos&pestana=r1");
    expect(direccionDeRecorridos(null)).toBe("/tablero?seccion=recorridos&pestana=nuevo");
  });
});
