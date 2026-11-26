/** QA desde el disco, defecto 9: el gráfico propio del recorrido se nombra por su pregunta, no por el nombre del tipo. */
import { describe, expect, it } from "vitest";

import { tituloConSuPregunta } from "./BloqueDeEscena";

const barras = { tipo: "barras" as const, consulta: { medida: "frecuencia" as const, variables: ["M3_edu"], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null } };
const pregunta = (v: string) => (v === "M3_edu" ? "Nivel educativo más alto" : null);

describe("el nombre de un gráfico de la escena", () => {
  it("si el título cayó en el nombre del tipo, lleva la pregunta por su nombre corto", () => {
    expect(tituloConSuPregunta("Barras", barras, pregunta)).toBe("Nivel educativo más alto");
  });
  it("un título propio, o una pregunta sin nombre a mano, queda como viene", () => {
    expect(tituloConSuPregunta("Escolaridad", barras, pregunta)).toBe("Escolaridad");
    expect(tituloConSuPregunta("Barras", barras, () => null)).toBe("Barras");
  });
});
