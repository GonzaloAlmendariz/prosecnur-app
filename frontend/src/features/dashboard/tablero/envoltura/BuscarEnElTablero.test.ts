import { describe, expect, it } from "vitest";
import type { Bloque, Pagina } from "../modelo/tipos";
import { buscarEnElTablero, conBuscar } from "./BuscarEnElTablero";

const bloque = (id: string, tipo: Bloque["tipo"] = "barras") => ({ id, tipo }) as Bloque;
const pagina = (id: string, nombre: string, bloques: Bloque[]) => ({ id, nombre, icono: "", base_datos: null, filtro: null, bloques }) as Pagina;

const TITULOS: Record<string, string> = { b1: "Turno en que estudia", b2: "Servicio de biblioteca", b3: "Satisfacción por ciclo", t1: "Nota de método" };
const tituloDe = (_p: Pagina, b: Bloque) => TITULOS[b.id] ?? "";
const paginas = [pagina("p1", "Resumen", [bloque("b1"), bloque("t1", "texto")]), pagina("p2", "Satisfacción", [bloque("b2"), bloque("b3")])];

describe("buscar en el tablero", () => {
  it("encuentra un bloque por parte de su título, sin importar tildes ni mayúsculas", () => {
    expect(buscarEnElTablero(paginas, tituloDe, "BIBLIO").map((r) => [r.pagina.id, r.bloque?.id])).toEqual([["p2", "b2"]]);
  });

  it("todas las palabras tienen que estar; las páginas van antes que los bloques", () => {
    expect(buscarEnElTablero(paginas, tituloDe, "satisfaccion").map((r) => r.titulo)).toEqual(["Satisfacción", "Satisfacción por ciclo"]);
    expect(buscarEnElTablero(paginas, tituloDe, "satisfaccion ciclo").map((r) => r.titulo)).toEqual(["Satisfacción por ciclo"]);
  });

  it("no busca en textos ni imágenes, y una consulta vacía no da nada", () => {
    expect(buscarEnElTablero(paginas, tituloDe, "método")).toEqual([]);
    expect(buscarEnElTablero(paginas, tituloDe, "   ")).toEqual([]);
  });

  it("aparece con más de 8 páginas", () => {
    expect(conBuscar(paginas)).toBe(false);
    expect(conBuscar(Array.from({ length: 8 }, (_, i) => pagina(`p${i}`, `Página ${i}`, [bloque("a")])))).toBe(false);
    expect(conBuscar(Array.from({ length: 9 }, (_, i) => pagina(`p${i}`, `Página ${i}`, [bloque("a")])))).toBe(true);
  });
});
