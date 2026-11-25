/** Qué cifras pide el panel de tipos: una vez por consulta distinta, y las del lienzo con su mismo id. */
import { describe, expect, it } from "vitest";

import { bloqueDePrueba } from "../../bloques/pruebaDeBloques";
import { bloquesQueSePiden, candidatosDe } from "./candidatos";

const barras = bloqueDePrueba("barras", { variables: ["P1"] }, {}, "b1");

describe("candidatos de la galería", () => {
  it("los tipos que dibujan la misma distribución comparten el pedido, que es el del bloque del lienzo", () => {
    const c = candidatosDe(barras, ["barras", "dona", "ranking", "tabla", "cifra"], "unica");
    expect(c.map((x) => x.pedido)).toEqual(["b1", "b1", "b1", "b1", "b1"]);
    expect(bloquesQueSePiden(c).map((b) => b.id)).toEqual(["b1"]);
    expect(c.find((x) => x.tipo === "dona")?.bloque).toMatchObject({ tipo: "dona", id: "b1" });
  });

  it("un tipo al que le falta el segmento no pide cifras: el motor lo rechazaría", () => {
    const c = candidatosDe(barras, ["barras", "cruce"], "unica");
    expect(c.find((x) => x.tipo === "cruce")?.pedido).toBeNull();
    expect(bloquesQueSePiden(c)).toHaveLength(1);
  });

  it("los mapas llevan su pictograma: no se piden", () => {
    const c = candidatosDe(barras, ["mapa_cobertura", "areas", "mapa_resultado"], "unica");
    expect(c.every((x) => x.pedido === null)).toBe(true);
  });

  it("una consulta distinta de la del bloque va con otro id", () => {
    const escala = bloqueDePrueba("escala", { variables: ["A1", "A2", "A3"] }, {}, "b2");
    const c = candidatosDe(escala, ["escala", "barras"], "escala");
    expect(c[0].pedido).toBe("b2");
    // Barras muestra una sola pregunta: su consulta ya no es la del bloque.
    expect(c[1].bloque.consulta?.variables).toEqual(["A1"]);
    expect(c[1].pedido).toBe("b2~2");
    expect(bloquesQueSePiden(c).map((b) => b.id)).toEqual(["b2", "b2~2"]);
  });
});
