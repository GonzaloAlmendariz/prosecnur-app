import { describe, expect, it } from "vitest";

import { tableroVacio } from "../modelo/normalizar";
import type { Pagina } from "../modelo/tipos";
import { resolverPagina } from "./pestanasTablero";

const pagina = (id: string): Pagina => ({ id, nombre: id, icono: "", filtro: null, bloques: [] });
const tablero = { ...tableroVacio(), paginas: [pagina("p1"), pagina("p2")] };

describe("resolverPagina", () => {
  it("abre la página que nombra la dirección por su id", () => {
    expect(resolverPagina(tablero, "p2")).toEqual({ pagina: tablero.paginas[1], retirada: false });
  });

  it("sin pestaña abre la primera, sin aviso", () => {
    expect(resolverPagina(tablero, null)).toEqual({ pagina: tablero.paginas[0], retirada: false });
  });

  it("una página que ya no existe abre la primera y lo marca para decirlo en pantalla", () => {
    expect(resolverPagina(tablero, "p9")).toEqual({ pagina: tablero.paginas[0], retirada: true });
  });

  it("un tablero sin páginas no abre ninguna ni marca retiro", () => {
    expect(resolverPagina(tableroVacio(), "p1")).toEqual({ pagina: null, retirada: false });
  });
});
