/**
 * El estado de la partida de un gráfico sin comparar nombra el tipo que se ve solo cuando un límite lo cambia
 * (`BloqueDeEscena.tsx`, `tipoPorCapacidad`): una dona que con otro filtro trae más de 5 respuestas pasa a barras y el
 * lugar se transforma (metamorfosis) en lugar de cambiar de golpe. Un cambio de forma entre escenas, una carga que espera
 * y un bloque que compara bases no cambian el estado.
 */
import { describe, expect, it } from "vitest";
import { bloqueDePrueba, resultadoDePrueba } from "../bloques/pruebaDeBloques";
import type { Bloque, Resultado } from "../modelo/tipos";
import { tipoPorCapacidad } from "./BloqueDeEscena";

const frecuencia = (n: number): Resultado =>
  resultadoDePrueba(
    "frecuencia",
    1000,
    Array.from({ length: n }, (_, i) => [String(i + 1), `Opción ${i + 1}`, 1 / n, Math.round(1000 / n), "publicable"] as [string, string, number, number, "publicable"]),
  );
const dona: Bloque = bloqueDePrueba("dona", { variables: ["P1"] }, { titulo: "Medio por el que se informa" });
const entrada = (vista: Bloque) => ({ vista, original: vista });

describe("el tipo por capacidad en el estado de la partida", () => {
  it("una dona de 4 respuestas se dibuja como dona: el estado no cambia", () => {
    expect(tipoPorCapacidad(entrada(dona), { estado: "listo", resultado: frecuencia(4) })).toBe("");
  });
  it("la misma dona con 9 respuestas pasa a barras y el estado lo dice", () => {
    expect(tipoPorCapacidad(entrada(dona), { estado: "listo", resultado: frecuencia(9) })).toBe(":barras");
  });
  it("mientras espera sus cifras, o si no se publicó, sigue siendo la que se veía", () => {
    expect(tipoPorCapacidad(entrada(dona), { estado: "cargando" })).toBe("");
    expect(tipoPorCapacidad(entrada(dona), { estado: "no_publicado" })).toBe("");
  });
  it("unas barras con 9 respuestas son barras: no hay límite que las cambie", () => {
    expect(tipoPorCapacidad(entrada(bloqueDePrueba("barras", { variables: ["P1"] })), { estado: "listo", resultado: frecuencia(9) })).toBe("");
  });
  it("un bloque que compara bases sigue su propia regla", () => {
    const conBases = bloqueDePrueba("dona", { variables: ["P1"], comparar_bases: [{ base_datos: "b1", variable: "P1" }, { base_datos: "b2", variable: "P1" }] });
    expect(tipoPorCapacidad(entrada(conBases), { estado: "listo", resultado: frecuencia(9) })).toBe("");
  });
});
