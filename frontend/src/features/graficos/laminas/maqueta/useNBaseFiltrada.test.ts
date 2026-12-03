import { describe, expect, it } from "vitest";
import { nDeCategorias } from "./useNBaseFiltrada";

const datos = (tipo: string, ns: number[]) => ({
  var: "srv_satisfaccion", base: "rep_servicios", pregunta: "", ordinal: true, tipo, modo_recetario: null, avisos: [],
  orden: { recetario: [], instrumento: [], frecuencia: [] },
  categorias: ns.map((n, i) => ({ codigo: String(i), etiqueta: String(i), n, pct: null, residual: false })),
});

describe("nDeCategorias", () => {
  it("la base filtrada es la suma de las categorías (ACNUR: 372 de 868 filas)", () => {
    expect(nDeCategorias(datos("select_one", [1, 2, 13, 116, 240]))).toBe(372);
  });
  it("en opción múltiple la suma no es la base: no se da", () => {
    expect(nDeCategorias(datos("select_multiple", [10, 20]))).toBeNull();
    expect(nDeCategorias(null)).toBeNull();
    expect(nDeCategorias(datos("select_one", []))).toBeNull();
  });
});
