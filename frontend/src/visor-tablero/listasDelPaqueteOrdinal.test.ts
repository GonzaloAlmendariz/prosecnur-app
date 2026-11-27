/**
 * El visor publicado pinta un nivel educativo con la secuencial (ítem 20 del checklist del tablero, 2026-11-27): el
 * índice del paquete no trae la marca de ordinal y el visor la perdía, así que la barra apilada salía en la categórica.
 */
import { describe, expect, it } from "vitest";
import { listasDelPaquete, type PaqueteAbierto } from "./origenPaquete";

const opcion = (codigo: string, etiqueta: string) => ({ codigo, etiqueta, no_sustantiva: false });
const paquete = {
  tablero: { bases: { predeterminada: "b1", rotulos: { b1: "Base" } } },
  indice: {
    listas: [
      { variable: "educ_madre", etiqueta: "Nivel educativo de la madre", lista: "educ", escala: false, confirmada: false, base_datos: "b1", opciones: [opcion("1", "Hasta secundaria completa"), opcion("2", "Superior técnica"), opcion("3", "Universitaria"), opcion("4", "Posgrado")] },
      { variable: "sexo", etiqueta: "Sexo", lista: "sexo", escala: false, confirmada: false, base_datos: "b1", opciones: [opcion("1", "Mujer"), opcion("2", "Hombre")] },
    ],
  },
} as unknown as PaqueteAbierto;

describe("listas del paquete", () => {
  it("un nivel educativo llega como ordinal y una lista sin orden no", () => {
    const listas = listasDelPaquete(paquete).b1;
    expect(listas.educ_madre.ordinal).toBe(true);
    expect(listas.sexo.ordinal).toBeUndefined();
  });
});
