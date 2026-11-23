import { describe, expect, it } from "vitest";
import { agregarBloque, bloqueNuevo } from "./operaciones";
import { compactarPaginas, lugarAlSoltar, lugarLibre } from "./lugarDeBloque";
import type { ConPosicion } from "./rejilla";
import type { Tablero } from "./tipos";

const b = (id: string, col: number, fila: number, ancho: number, alto: number): ConPosicion => ({ id, posicion: { col, fila, ancho, alto } });

describe("lugar de un bloque añadido con un clic", () => {
  it("llena el ancho de la última fila antes de abrir otra", () => {
    const t = { ancho: 4, alto: 6 };
    expect(lugarLibre([], t)).toEqual({ col: 0, fila: 0 });
    const uno = [b("a", 0, 0, 4, 6)];
    expect(lugarLibre(uno, t)).toEqual({ col: 4, fila: 0 });
    const dos = [...uno, b("b", 4, 0, 4, 6)];
    expect(lugarLibre(dos, t)).toEqual({ col: 8, fila: 0 });
    const tres = [...dos, b("c", 8, 0, 4, 6)];
    expect(lugarLibre(tres, t)).toEqual({ col: 0, fila: 6 });
    // Cinco bloques añadidos seguidos: tres en la primera fila y dos en la segunda, no cinco apilados a la izquierda.
    const cuatro = [...tres, b("d", 0, 6, 4, 6)];
    expect(lugarLibre(cuatro, t)).toEqual({ col: 4, fila: 6 });
  });

  it("un bloque que no cabe en lo que queda de la fila baja a la siguiente", () => {
    expect(lugarLibre([b("a", 0, 0, 8, 4)], { ancho: 6, alto: 4 })).toEqual({ col: 0, fila: 4 });
    expect(lugarLibre([b("a", 0, 0, 8, 4)], { ancho: 4, alto: 4 })).toEqual({ col: 8, fila: 0 });
  });

  it("junto a un bloque alto, usa el hueco bajo el vecino más corto", () => {
    const pagina = [b("alto", 0, 0, 6, 10), b("x", 6, 0, 6, 4), b("y", 6, 4, 6, 4)];
    expect(lugarLibre(pagina, { ancho: 6, alto: 4 })).toEqual({ col: 6, fila: 8 });
  });
});

describe("lugar de un bloque soltado con el puntero", () => {
  const pagina = [b("a", 0, 0, 6, 6), b("b", 6, 0, 6, 6), b("c", 0, 6, 6, 6)];

  it("cae en la columna y la fila del puntero, no al final de la página", () => {
    // El puntero sobre el hueco de la derecha de la segunda fila.
    expect(lugarAlSoltar(pagina, { ancho: 6, alto: 6 }, { col: 9, fila: 7 })).toEqual({ col: 6, fila: 6, ancho: 6, alto: 6 });
  });

  it("soltado sobre la mitad de arriba de un bloque, entra en su lugar y el bloque cede", () => {
    const destino = lugarAlSoltar(pagina, { ancho: 6, alto: 4 }, { col: 2, fila: 1.5 });
    expect(destino).toEqual({ col: 0, fila: 0, ancho: 6, alto: 4 });
  });

  it("soltado sobre la mitad de abajo de un bloque, queda justo después de él", () => {
    // "b" ocupa las filas 0 a 5 de la derecha: soltar en su fila 4 deja el nuevo en la 6, bajo él.
    expect(lugarAlSoltar(pagina, { ancho: 6, alto: 4 }, { col: 9, fila: 4.2 })).toEqual({ col: 6, fila: 6, ancho: 6, alto: 4 });
  });

  it("no sale de las doce columnas ni deja un hueco bajo el final de la página", () => {
    expect(lugarAlSoltar(pagina, { ancho: 4, alto: 3 }, { col: 11.8, fila: 40 })).toEqual({ col: 8, fila: 6, ancho: 4, alto: 3 });
    expect(lugarAlSoltar([], { ancho: 4, alto: 3 }, { col: -3, fila: 5 })).toEqual({ col: 0, fila: 0, ancho: 4, alto: 3 });
  });

  it("es el mismo lugar que deja agregar el bloque ahí", () => {
    const doc = { paginas: [{ id: "p", nombre: "P", bloques: [] }] } as unknown as Tablero;
    let t = doc;
    const ids: string[] = [];
    for (const [col, fila] of [[0, 0], [6, 0], [0, 6]] as const) {
      const nuevo = bloqueNuevo(t, "barras");
      ids.push(nuevo.id);
      t = agregarBloque(t, "p", nuevo, { col, fila, ancho: 6, alto: 6 });
    }
    const actuales = t.paginas[0].bloques;
    const tamano = { ancho: 4, alto: 6 };
    const guia = lugarAlSoltar(actuales, tamano, { col: 8, fila: 2 });
    const soltado = bloqueNuevo(t, "barras");
    const despues = agregarBloque(t, "p", soltado, { col: guia.col, fila: guia.fila });
    expect(despues.paginas[0].bloques.find((x) => x.id === soltado.id)?.posicion).toEqual(guia);
  });
});

describe("compactar al abrir", () => {
  const pagina = (bloques: ConPosicion[]) => ({ id: "p", nombre: "P", bloques });

  it("un documento con huecos queda como lo dejaría el primer cambio en el lienzo", () => {
    // La cifra ocupa tres columnas de la primera fila; el bloque de la derecha estaba guardado debajo, con un hueco encima.
    const t = { paginas: [pagina([b("cifra", 0, 0, 3, 3), b("izq", 0, 3, 6, 6), b("der", 6, 3, 6, 6)])] } as unknown as Tablero;
    const c = compactarPaginas(t);
    expect(c.paginas[0].bloques.map((x) => [x.id, x.posicion.col, x.posicion.fila])).toEqual([
      ["cifra", 0, 0],
      ["izq", 0, 3],
      ["der", 6, 0],
    ]);
    // Compactar otra vez no cambia nada: es la regla del lienzo, ya aplicada.
    expect(compactarPaginas(c)).toBe(c);
  });

  it("un documento ya compacto vuelve tal cual, el mismo objeto", () => {
    const t = { paginas: [pagina([b("a", 0, 0, 6, 6), b("c", 6, 0, 6, 6)])] } as unknown as Tablero;
    expect(compactarPaginas(t)).toBe(t);
  });
});
