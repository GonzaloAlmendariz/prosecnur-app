import { describe, expect, it } from "vitest";

import { entradaDe, escenaEnBlanco } from "../modelo/operacionesDeEscenas";
import { conTitularDePartida } from "./titularDelBloque";

const titulos: Record<string, string> = { b1: "Ambientes sostenibles", b2: "Satisfacción general" };
const titularDe = (b: string) => titulos[b] ?? "";
const conBloque = (id: string, bloque: string | null, titular: string) =>
  escenaEnBlanco(id, { titular, encuadre: { pagina: bloque ? "p" : null, bloques: bloque ? [entradaDe(bloque)] : [], principal: null }, clase: bloque ? null : "texto" });

describe("titular de partida al cambiar el encuadre", () => {
  it("el titular de partida pasa al del nuevo primer bloque", () => {
    const antes = conBloque("s1", "b1", "Ambientes sostenibles");
    const despues = conBloque("s1", "b2", "Ambientes sostenibles");
    expect(conTitularDePartida(antes, despues, titularDe).titular).toBe("Satisfacción general");
  });

  it("sin bloques, el titular de partida queda vacío: un cierre no hereda el de un gráfico", () => {
    const antes = conBloque("s1", "b1", "Ambientes sostenibles");
    const despues = conBloque("s1", null, "Ambientes sostenibles");
    expect(conTitularDePartida(antes, despues, titularDe).titular).toBe("");
  });

  it("un titular escrito por el analista se conserva", () => {
    const antes = conBloque("s1", "b1", "Lo que más pesa en la elección");
    const despues = conBloque("s1", "b2", "Lo que más pesa en la elección");
    expect(conTitularDePartida(antes, despues, titularDe).titular).toBe("Lo que más pesa en la elección");
  });
});
