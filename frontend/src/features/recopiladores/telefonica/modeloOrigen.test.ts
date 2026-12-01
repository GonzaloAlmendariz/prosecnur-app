import { describe, expect, it } from "vitest";

import { normalizarConfigTelefonica, type StatusDelBarrido } from "../../../api/materialTelefonica";
import {
  agregarOperador,
  agruparPorClase,
  claseDelDestino,
  idDeColumna,
  moverDeClase,
  quitarOperador,
  renombrarOperador,
} from "./modeloOrigen";

const CATALOGO: StatusDelBarrido[] = [
  { codigo: "no_barrido", status: "No barrido", clase: "pendiente" },
  { codigo: "efectivo", status: "Efectivo", clase: "efectiva" },
  { codigo: "rechazo", status: "Rechazo", clase: "rechazo" },
  { codigo: "apagado", status: "Apagado", clase: "no_contacto" },
  { codigo: "colgo_corto", status: "Colgó / Cortó la llamada", clase: "pendiente" },
];

describe("status del barrido por clase", () => {
  it("agrupa en las cinco clases con el número de orden de la lista completa", () => {
    const g = agruparPorClase(CATALOGO);
    expect(g.pendiente.map((s) => [s.orden, s.status])).toEqual([[1, "No barrido"], [5, "Colgó / Cortó la llamada"]]);
    expect(g.efectiva.map((s) => s.orden)).toEqual([2]);
    expect(g.invalido).toEqual([]);
  });

  it("mover de clase cambia sólo la clase y conserva el orden del catálogo", () => {
    const nuevo = moverDeClase(CATALOGO, "colgo_corto", "rechazo");
    expect(nuevo?.map((s) => s.codigo)).toEqual(CATALOGO.map((s) => s.codigo));
    expect(nuevo?.find((s) => s.codigo === "colgo_corto")?.clase).toBe("rechazo");
    expect(nuevo?.filter((s, i) => s.clase !== CATALOGO[i].clase)).toHaveLength(1);
  });

  it("no hay nada que guardar si la clase es la misma o el código no existe", () => {
    expect(moverDeClase(CATALOGO, "efectivo", "efectiva")).toBeNull();
    expect(moverDeClase(CATALOGO, "no_existe", "rechazo")).toBeNull();
  });

  it("el destino es la columna o la clase de la tarjeta sobre la que se suelta", () => {
    expect(claseDelDestino(idDeColumna("invalido"), CATALOGO)).toBe("invalido");
    expect(claseDelDestino("apagado", CATALOGO)).toBe("no_contacto");
    expect(claseDelDestino("clase:otra", CATALOGO)).toBeNull();
    expect(claseDelDestino("nadie", CATALOGO)).toBeNull();
  });

  it("lee el catálogo con su clase como lo serializa R y una clase desconocida cae en pendiente", () => {
    const c = normalizarConfigTelefonica({ status: [{ codigo: ["efectivo"], status: ["Efectivo"], clase: ["efectiva"] }, { codigo: "x", status: "X", clase: "rara" }] });
    expect(c.status).toEqual([{ codigo: "efectivo", status: "Efectivo", clase: "efectiva" }, { codigo: "x", status: "X", clase: "pendiente" }]);
  });
});

describe("lista de operadores", () => {
  const LISTA = ["Ana Torres", "Luis Rojas"];

  it("agrega al final y rechaza vacío o repetido sin distinguir mayúsculas", () => {
    expect(agregarOperador(LISTA, "  Rosa Díaz ")).toEqual({ lista: ["Ana Torres", "Luis Rojas", "Rosa Díaz"] });
    expect(agregarOperador(LISTA, "  ")).toEqual({ error: "Falta el nombre del operador." });
    expect(agregarOperador(LISTA, "ana torres")).toEqual({ error: '"ana torres" ya está en la lista.' });
  });

  it("renombra en su lugar y no choca consigo mismo", () => {
    expect(renombrarOperador(LISTA, "Luis Rojas", "Luis Rojas P.")).toEqual({ lista: ["Ana Torres", "Luis Rojas P."] });
    expect(renombrarOperador(LISTA, "Luis Rojas", "LUIS ROJAS")).toEqual({ lista: ["Ana Torres", "LUIS ROJAS"] });
    expect(renombrarOperador(LISTA, "Luis Rojas", "Ana Torres")).toEqual({ error: '"Ana Torres" ya está en la lista.' });
  });

  it("quitar saca sólo a ese operador", () => {
    expect(quitarOperador(LISTA, "Ana Torres")).toEqual(["Luis Rojas"]);
  });
});
