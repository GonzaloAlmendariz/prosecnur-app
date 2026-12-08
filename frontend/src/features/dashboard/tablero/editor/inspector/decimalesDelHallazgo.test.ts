/**
 * Q13: el grupo Formato de un hallazgo quedaba con la mitad vacía porque no ofrecía los decimales que el bloque sí lee
 * (`decimalesDeLaCifra`). El inspector los ofrece y el bloque los usa.
 */

import { describe, expect, it } from "vitest";
import { decimalesDeLaCifra } from "../../bloques/Cifra";
import { conFormato } from "../../modelo/formatoBloque";
import type { Bloque } from "../../modelo/tipos";
import { CON_DECIMALES } from "./Formato";

const hallazgo = (aspecto: Bloque["aspecto"]): Bloque => ({
  id: "b1",
  tipo: "hallazgo",
  posicion: { col: 0, fila: 0, ancho: 4, alto: 4 },
  consulta: { medida: "frecuencia", variables: ["satisf"], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null },
  aspecto,
  interaccion: {},
  animacion: {},
});

describe("decimales del hallazgo (Q13)", () => {
  it("el inspector ofrece los decimales del hallazgo", () => {
    expect(CON_DECIMALES.has("hallazgo")).toBe(true);
  });

  it("los decimales elegidos llegan a la cifra del hallazgo", () => {
    expect(decimalesDeLaCifra(hallazgo(conFormato({}, { decimales: 0 })), null)).toBe(0);
    expect(decimalesDeLaCifra(hallazgo(conFormato({}, { decimales: 2 })), null)).toBe(2);
  });
});
