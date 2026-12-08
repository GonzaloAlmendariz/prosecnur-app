import { expect, it } from "vitest";

import type { Bloque, ItemDeCifra } from "../modelo/tipos";
import { cifrasQueFallan, filaSinLasQueFallan } from "./cifrasQueFallan";

const item = (id: string, variable: string, medida: ItemDeCifra["medida"] = "frecuencia"): ItemDeCifra => ({ id, medida, variables: [variable], codigo: null });
const fila: Bloque = {
  id: "b1", tipo: "fila_cifras", posicion: { col: 0, fila: 0, ancho: 12, alto: 2 }, aspecto: {}, interaccion: {}, animacion: {},
  consulta: { medida: "frecuencia", variables: [], cruce: null, cortes: true, filtro: null, comparar_total: false, base_datos: null,
    items: [item("i1", "sexo"), item("i2", "satisf", "promedio"), item("i3", "turno")] },
};
const errorDelMotor = { code: "E_TABLERO_MEDIDA", detalles: { variable: "satisf", medida: "promedio", codigos: ["99"] } };

it("la causa del motor apunta a la cifra de su pregunta y medida", () => {
  expect(cifrasQueFallan(fila, errorDelMotor)).toEqual(["i2"]);
  expect(cifrasQueFallan(fila, { details: { variable: "satisf" } })).toEqual(["i2"]);
  expect(cifrasQueFallan(fila, { detalles: { variable: "otra" } })).toEqual([]);
  expect(cifrasQueFallan(fila, new Error("sin detalle"))).toEqual([]);
});

it("las demás cifras se piden sin la que falla", () => {
  expect(filaSinLasQueFallan(fila, ["i2"])?.consulta?.items.map((i) => i.id)).toEqual(["i1", "i3"]);
  expect(filaSinLasQueFallan(fila, ["i1", "i2", "i3"])).toBeNull();
  expect(filaSinLasQueFallan(fila, [])).toBeNull();
});
