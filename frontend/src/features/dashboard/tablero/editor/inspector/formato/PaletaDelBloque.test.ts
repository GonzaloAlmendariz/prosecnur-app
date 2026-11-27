/** El control "Paleta" del inspector: qué bloques lo ofrecen y que aplica la paleta a la lista de la pregunta. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Tablero } from "../../../modelo/tipos";

const ediciones: ((d: Tablero) => Tablero)[] = [];
vi.mock("../../../datos/editarDocumento", () => ({ editarDocumento: (f: (d: Tablero) => Tablero) => ediciones.push(f) }));

const { aplicarPaletaALista } = await import("../../colores/aplicarPaleta");
const { ofrecePaleta } = await import("./PaletaDelBloque");
const { bloqueDePrueba } = await import("../../../bloques/pruebaDeBloques");
const { capasDe } = await import("../../../modelo/bases");
const { muestrasDePaleta } = await import("../../../modelo/paletas");

beforeEach(() => {
  ediciones.length = 0;
});

describe("Paleta en el inspector del bloque", () => {
  it("la ofrecen los bloques que distinguen opciones por color, no la escala divergente ni las barras", () => {
    expect(ofrecePaleta(bloqueDePrueba("escala", { variables: ["a", "b"] }))).toBe(true);
    expect(ofrecePaleta(bloqueDePrueba("dona", { variables: ["a"] }))).toBe(true);
    expect(ofrecePaleta(bloqueDePrueba("cruce", { variables: ["a"], cruce: "c", medida: "cruce" }))).toBe(true);
    expect(ofrecePaleta(bloqueDePrueba("escala", { variables: ["a", "b"] }, { variante: "divergente" }))).toBe(false);
    expect(ofrecePaleta(bloqueDePrueba("barras", { variables: ["a"] }))).toBe(false);
  });

  it("aplica la paleta a la lista de la base en el documento", () => {
    const opciones = ["1", "2", "3", "4"].map((codigo) => ({ codigo, etiqueta: codigo, no_sustantiva: false }));
    aplicarPaletaALista("base", { lista: "frecuencia", opciones, escala: false }, "secuencial");
    expect(ediciones).toHaveLength(1);
    const documento = { bases: { predeterminada: "base" }, paletas: {}, rotulos: {}, excluidas: {}, agrupaciones: {}, territorio: {}, escalas: {} } as unknown as Tablero;
    const nuevo = ediciones[0](documento);
    expect(Object.values(capasDe(nuevo, "base").paletas.frecuencia ?? {})).toEqual(muestrasDePaleta("secuencial", 4).map((c) => c.hex));
  });
});
