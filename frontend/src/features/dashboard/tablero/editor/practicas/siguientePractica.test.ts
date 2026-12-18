import { describe, expect, it } from "vitest";
import type { Practica } from "../../modelo/buenasPracticasTablero";
import { tableroVacio } from "../../modelo/normalizar";
import type { Bloque, Pagina, Tablero } from "../../modelo/tipos";
import { siguientePractica } from "./siguientePractica";

const b = (id: string, fila: number): Bloque => ({ id, tipo: "barras", posicion: { col: 0, fila, ancho: 4, alto: 4 }, consulta: null, aspecto: {}, interaccion: {}, animacion: {} });
const pagina = (id: string, bloques: Bloque[]): Pagina => ({ id, nombre: id, icono: "", base_datos: null, filtro: null, bloques });
const t: Tablero = { ...tableroVacio(), paginas: [pagina("p1", [b("a", 0), b("c", 2), b("b", 1)]), pagina("p2", [b("d", 0)])] };
const p = (bloqueId: string | null, paginaId: string | null = bloqueId ? (bloqueId === "d" ? "p2" : "p1") : null): Practica => ({ regla: "sin_valores", nivel: "aviso", texto: bloqueId ?? "tablero", paginaId, bloqueId });

describe("siguiente sugerencia desde Diseño", () => {
  const lista = [p(null), p("d"), p("c"), p("b")];

  it("sin elegido, la primera desde el inicio de la página abierta; las del tablero no llevan a ningún lado", () => {
    expect(siguientePractica(t, lista, { paginaId: "p1", bloqueId: null })?.bloqueId).toBe("b");
    expect(siguientePractica(t, lista, { paginaId: "p2", bloqueId: null })?.bloqueId).toBe("d");
  });

  it("con un bloque elegido, la que sigue en orden de lectura; al final vuelve a la primera", () => {
    expect(siguientePractica(t, lista, { paginaId: "p1", bloqueId: "b" })?.bloqueId).toBe("c");
    expect(siguientePractica(t, lista, { paginaId: "p1", bloqueId: "c" })?.bloqueId).toBe("d");
    expect(siguientePractica(t, lista, { paginaId: "p2", bloqueId: "d" })?.bloqueId).toBe("b");
  });

  it("sin sugerencias con bloque, ninguna", () => {
    expect(siguientePractica(t, [p(null), p(null, "p1")], { paginaId: "p1", bloqueId: null })).toBeNull();
  });
});
