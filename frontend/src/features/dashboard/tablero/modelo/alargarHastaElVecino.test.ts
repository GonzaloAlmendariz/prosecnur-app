import { describe, expect, it } from "vitest";
import { alargarHastaElVecino } from "./alargarHastaElVecino";

const b = (id: string, col: number, fila: number, ancho: number, alto: number) => ({ id, posicion: { col, fila, ancho, alto } });
const altos = (xs: ReturnType<typeof b>[]) => Object.fromEntries(alargarHastaElVecino(xs).map((x) => [x.id, x.posicion.alto]));

describe("alargarHastaElVecino", () => {
  it("el mapa de la derecha baja hasta el pie de los dos bloques de la izquierda (caso de la práctica)", () => {
    const pagina = [b("escala", 0, 0, 7, 6), b("mapa", 7, 0, 5, 9), b("lineas", 0, 6, 7, 6), b("tabla", 0, 12, 6, 6), b("ficha", 6, 12, 6, 6)];
    expect(altos(pagina)).toEqual({ escala: 6, mapa: 12, lineas: 6, tabla: 6, ficha: 6 });
  });

  it("no se solapa: si otro bloque empieza antes en sus columnas, se detiene ahí", () => {
    const pagina = [b("alto", 0, 0, 6, 10), b("corto", 6, 0, 6, 4), b("debajo", 6, 6, 6, 4)];
    expect(altos(pagina)).toEqual({ alto: 10, corto: 6, debajo: 4 });
  });

  it("un bloque solo en su franja no crece, y la última fila de la página tampoco", () => {
    const pagina = [b("a", 0, 0, 12, 4), b("b", 0, 4, 6, 3), b("c", 6, 4, 6, 3)];
    expect(alargarHastaElVecino(pagina)).toEqual(pagina);
  });
});
