/**
 * Las barras de una pregunta nominal larga se leen de mayor a menor (prueba con un estudio real, D12): "Lugar de
 * nacimiento" con 27 opciones salía en el orden del cuestionario, que era el alfabético.
 */
import { describe, expect, it } from "vitest";
import { formatoDelBloque } from "./BloqueMarco";
import { filasDeBarras } from "./Barras";
import { bloqueDePrueba, resultadoDePrueba } from "./pruebaDeBloques";

const opciones = Array.from({ length: 10 }, (_, i) => String(i + 1));
// Alfabético en el cuestionario; Lima (código 7) es la mayor.
const r = resultadoDePrueba(
  "frecuencia",
  400,
  opciones.map((c, i) => [c, `Departamento ${String.fromCharCode(65 + i)}`, c === "7" ? 0.6 : 0.4 / 9, c === "7" ? 240 : 18, "publicable", 400]),
);

describe("orden de partida de las barras", () => {
  const b = bloqueDePrueba("barras", { variables: ["P1"] });

  it("nominal de más de 8 opciones: la mayor primero", () => {
    const f = formatoDelBloque(b, { listas: { P1: { lista: "dep", escala: false, opciones } } });
    expect(filasDeBarras(b, r, "publicable", f)[0].codigo).toBe("7");
  });

  it("una escala, o sin saber la lista, en el orden del cuestionario", () => {
    expect(filasDeBarras(b, r, "publicable", formatoDelBloque(b, { listas: { P1: { lista: "dep", escala: true, opciones } } }))[0].codigo).toBe("1");
    expect(filasDeBarras(b, r, "publicable", formatoDelBloque(b, {}))[0].codigo).toBe("1");
  });

  it("el orden que eligió el analista manda", () => {
    const propio = bloqueDePrueba("barras", { variables: ["P1"] }, { orden: "cuestionario" });
    expect(filasDeBarras(propio, r, "publicable", formatoDelBloque(propio, { listas: { P1: { lista: "dep", escala: false, opciones } } }))[0].codigo).toBe("1");
  });
});
