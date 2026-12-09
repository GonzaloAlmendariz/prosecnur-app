import { describe, expect, it } from "vitest";
import type { Bloque, Pagina, Tablero, TipoBloque } from "../../modelo/tipos";
import { pendientesDelDiseno, siguientePendiente } from "./siguienteSinTerminar";

const bloque = (id: string, tipo: TipoBloque, fila: number, col: number, conPregunta: boolean): Bloque => ({
  id,
  tipo,
  posicion: { col, fila, ancho: 4, alto: 4 },
  consulta: conPregunta ? ({ medida: "frecuencia", variables: ["P1"], items: [], cruce: null, cortes: true, comparar_total: false } as unknown as Bloque["consulta"]) : null,
  aspecto: {},
  interaccion: {},
  animacion: {},
});

const pagina = (id: string, bloques: Bloque[]): Pagina => ({ id, nombre: id, icono: "", base_datos: null, filtro: null, bloques });

// Página A: a2 (fila 0, col 4) sin pregunta y a1 (fila 0, col 0) completo, a3 (fila 4) sin texto. Página B: b1 sin pregunta.
const tablero = {
  paginas: [
    pagina("A", [bloque("a2", "barras", 0, 4, false), bloque("a1", "barras", 0, 0, true), bloque("a3", "texto", 4, 0, false)]),
    pagina("B", [bloque("b1", "barras", 0, 0, false)]),
  ],
} as unknown as Tablero;

describe("bloques sin terminar desde Diseño", () => {
  it("los lista página por página y en orden de lectura, con lo que les falta", () => {
    expect(pendientesDelDiseno(tablero)).toEqual([
      { paginaId: "A", bloqueId: "a2", falta: "Sin pregunta" },
      { paginaId: "A", bloqueId: "a3", falta: "Sin texto" },
      { paginaId: "B", bloqueId: "b1", falta: "Sin pregunta" },
    ]);
  });

  it("sin bloque elegido empieza en la página abierta; con uno elegido sigue después de él", () => {
    expect(siguientePendiente(tablero, { paginaId: "A", bloqueId: null })?.bloqueId).toBe("a2");
    expect(siguientePendiente(tablero, { paginaId: "B", bloqueId: null })?.bloqueId).toBe("b1");
    expect(siguientePendiente(tablero, { paginaId: "A", bloqueId: "a1" })?.bloqueId).toBe("a2");
    expect(siguientePendiente(tablero, { paginaId: "A", bloqueId: "a2" })?.bloqueId).toBe("a3");
    expect(siguientePendiente(tablero, { paginaId: "A", bloqueId: "a3" })).toEqual({ paginaId: "B", bloqueId: "b1", falta: "Sin pregunta" });
  });

  it("después del último vuelve al primero, y sin pendientes no hay siguiente", () => {
    expect(siguientePendiente(tablero, { paginaId: "B", bloqueId: "b1" })?.bloqueId).toBe("a2");
    const completo = { paginas: [pagina("A", [bloque("a1", "barras", 0, 0, true)])] } as unknown as Tablero;
    expect(siguientePendiente(completo, { paginaId: "A", bloqueId: null })).toBeNull();
  });
});
