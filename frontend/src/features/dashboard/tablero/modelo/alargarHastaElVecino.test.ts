import { describe, expect, it } from "vitest";
import { altoHastaElVecino } from "./alargarHastaElVecino";

const b = (id: string, col: number, fila: number, ancho: number, alto: number) => ({ id, posicion: { col, fila, ancho, alto } });

describe("altoHastaElVecino", () => {
  it("el mapa de la derecha baja hasta el pie de los dos bloques de la izquierda (caso de la práctica)", () => {
    const pagina = [b("escala", 0, 0, 7, 6), b("mapa", 7, 0, 5, 9), b("lineas", 0, 6, 7, 6), b("tabla", 0, 12, 6, 6), b("ficha", 6, 12, 6, 6)];
    expect(altoHastaElVecino(pagina, "mapa")).toBe(12);
    for (const id of ["escala", "lineas", "tabla", "ficha"]) expect(altoHastaElVecino(pagina, id)).toBeNull();
  });

  it("no se solapa: si otro bloque empieza antes en sus columnas, se detiene ahí", () => {
    const pagina = [b("alto", 0, 0, 6, 10), b("corto", 6, 0, 6, 4), b("debajo", 6, 6, 6, 4)];
    expect(altoHastaElVecino(pagina, "corto")).toBe(6);
    expect(altoHastaElVecino(pagina, "debajo")).toBeNull();
  });

  it("un bloque solo en su franja no crece, ni el de la última fila, ni uno que no está en la página", () => {
    const pagina = [b("a", 0, 0, 12, 4), b("b", 0, 4, 6, 3), b("c", 6, 4, 6, 3)];
    for (const id of ["a", "b", "c", "otro"]) expect(altoHastaElVecino(pagina, id)).toBeNull();
  });

  it("si el vecino de su franja es más corto que él, no cambia nada", () => {
    const pagina = [b("largo", 0, 0, 6, 8), b("corto", 6, 0, 6, 5), b("pie", 6, 5, 6, 3)];
    expect(altoHastaElVecino(pagina, "largo")).toBeNull();
  });
});
