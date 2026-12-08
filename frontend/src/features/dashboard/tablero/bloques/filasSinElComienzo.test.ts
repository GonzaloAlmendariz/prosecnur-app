import { describe, expect, it } from "vitest";
import { filasSinElComienzo } from "./Escala";

const entradas = [
  { clave: "c1", enunciado: "La formación desarrolla la competencia: Estados financieros." },
  { clave: "c2", enunciado: "La formación desarrolla la competencia: Tributación." },
  { clave: "c3", enunciado: "La formación desarrolla la competencia: Costos y presupuestos." },
];

describe("filas de una escala que comparten el comienzo", () => {
  it("con el comienzo en el título, cada fila dice solo lo que la distingue", () => {
    const m = filasSinElComienzo("La formación desarrolla la competencia", entradas);
    expect(m?.get("c1")).toBe("Estados financieros");
    expect(m?.get("c2")).toBe("Tributación");
  });

  it("sin título propio, las filas conservan el enunciado: el título de partida puede ser la sección", () => {
    expect(filasSinElComienzo("", entradas)).toBeNull();
    expect(filasSinElComienzo("La formación desarrolla la competencia", entradas)?.get("c3")).toBe("Costos y presupuestos");
  });

  it("con otro título, las filas conservan el enunciado entero", () => {
    expect(filasSinElComienzo("Competencias", entradas)).toBeNull();
  });

  it("sin comienzo común no cambia nada", () => {
    expect(filasSinElComienzo("Gestión", [
      { clave: "a", enunciado: "Las autoridades informan a tiempo las decisiones." },
      { clave: "b", enunciado: "Los procesos administrativos de la Unidad son ágiles." },
    ])).toBeNull();
  });
});
