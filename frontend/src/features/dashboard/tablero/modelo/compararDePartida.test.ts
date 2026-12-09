import { describe, expect, it } from "vitest";
import { bloqueNuevo } from "./operaciones";
import type { Consulta } from "./tipos";

const consulta: Consulta = { medida: "frecuencia", variables: ["turno"], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null };
const vacio = { paginas: [] };

describe("comparar con el total de partida", () => {
  it("una cifra nueva y una fila de cifras nacen comparando con el total", () => {
    expect(bloqueNuevo(vacio, "cifra", consulta).consulta?.comparar_total).toBe(true);
    expect(bloqueNuevo(vacio, "fila_cifras", { ...consulta, medida: "conteo", variables: [] }).consulta?.comparar_total).toBe(true);
  });
  it("los demás tipos siguen apagados", () => {
    expect(bloqueNuevo(vacio, "barras", consulta).consulta?.comparar_total).toBe(false);
    expect(bloqueNuevo(vacio, "dona", consulta).consulta?.comparar_total).toBe(false);
  });
});
