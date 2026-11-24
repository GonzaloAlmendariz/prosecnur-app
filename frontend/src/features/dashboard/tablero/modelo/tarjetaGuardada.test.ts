/**
 * La tarjeta de diferencias guardada en una escena: el pedido al motor (filtro de la escena más el de su lado), lo que
 * se lee del paquete (lo mismo que escribe R, sin inventar nada) y sus fichas.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ESCENAS_VIVAS } from "../arnes/vivoDelArnes";
import { vistaDeLaTarjeta, type TarjetaDibujable } from "./tarjetaDeDiferencias";
import { fichasDeLaEscena, mismoFiltro, normalizarTarjetaPublicada, opcionDeLaEscena, pedidoDeLaEscena, sinCapaDePresentacion, type NombresDeLaTarjeta } from "./tarjetaGuardada";
import type { DiferenciasDeEscena, Escena } from "./tipos";

const base = ESCENAS_VIVAS.find((e) => e.id === "s-laboral") as Escena;
const D: DiferenciasDeEscena = { bloque: "b_lab", lado: null, variable: "L_sit", codigo: "1", por: "E_dist", otra: null };
const con = (d: DiferenciasDeEscena | null, cambios: Partial<Escena> = {}): Escena => ({ ...base, ...cambios, estado: { ...base.estado, ...(cambios.estado ?? {}), diferencias: d } });
const entrada = (bloque: string, lado: "a" | "b" | null, filtro: Escena["estado"]["filtro"] = []) => ({ bloque, lado, filtro, forma: null, item: null, tramo: null });

describe("el pedido de la tarjeta guardada", () => {
  it("lleva el bloque, la comparación y el filtro de la escena", () => {
    const e = con(D, { estado: { ...base.estado, filtro: [{ variable: "E_sex", codigo: "2" }] } });
    expect(pedidoDeLaEscena(e)).toEqual({ variable: "L_sit", codigo: "1", por: "E_dist", otra: null, corte: [{ variable: "E_sex", codigo: "2" }], bloque: "b_lab" });
  });

  it("en una comparación, el filtro de su lado reemplaza al de la escena en la misma pregunta", () => {
    const e = con(
      { ...D, lado: "b" },
      {
        composicion: "comparacion",
        encuadre: { pagina: "p1", principal: null, bloques: [entrada("b_lab", "a"), entrada("b_lab", "b", [{ variable: "E_sex", codigo: "1" }])] },
        estado: { ...base.estado, filtro: [{ variable: "E_sex", codigo: "2" }, { variable: "E_niv", codigo: "3" }] },
      },
    );
    expect(pedidoDeLaEscena(e)?.corte).toEqual([{ variable: "E_niv", codigo: "3" }, { variable: "E_sex", codigo: "1" }]);
    expect(pedidoDeLaEscena(con({ ...D, lado: "a" }, { ...e, estado: { ...e.estado } }))?.corte).toEqual([{ variable: "E_sex", codigo: "2" }, { variable: "E_niv", codigo: "3" }]);
  });

  it("sin tarjeta, en una escena con clase o con su gráfico fuera del encuadre no se pide nada", () => {
    expect(pedidoDeLaEscena(con(null))).toBeNull();
    expect(pedidoDeLaEscena(con(D, { clase: "portada" }))).toBeNull();
    expect(pedidoDeLaEscena(con({ ...D, bloque: "otro" }))).toBeNull();
    expect(pedidoDeLaEscena(con({ ...D, lado: "a" }))).toBeNull();
  });

  it("con el total no viaja otra respuesta, y el orden de los filtros no cambia el estado", () => {
    expect(pedidoDeLaEscena(con({ ...D, por: "total", otra: "2" }))?.otra).toBeNull();
    const p = pedidoDeLaEscena(con(D));
    if (!p) throw new Error("sin pedido");
    const a = { variable: "E_sex", codigo: "1" };
    const b = { variable: "E_niv", codigo: "2" };
    expect(mismoFiltro({ ...p, corte: [a, b] }, { ...p, corte: [b, a] })).toBe(true);
    expect(mismoFiltro({ ...p, corte: [a] }, { ...p, corte: [{ ...a, codigo: "2" }] })).toBe(false);
  });

  it("con la tarjeta se retira la capa de presentación; sin nada que retirar, la escena es la misma", () => {
    const limpia = sinCapaDePresentacion({ ...base, apoyo: "Texto", elementos: [{ id: "x", tipo: "cita", texto: "Cita", autor: "", lugar: null }] });
    expect(limpia).toMatchObject({ apoyo: "", elementos: [] });
    expect(sinCapaDePresentacion(limpia)).toBe(limpia);
  });
});

// Lo que R escribe en el paquete (`.tablero_dif_publicable`, desde acnur_acg): el mismo archivo que fija la proyección.
const FIXTURE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../../../api/tests/testthat/fixtures/tablero/diferencias-publicada.json");
const CASOS = (JSON.parse(readFileSync(FIXTURE, "utf8")) as { casos: { nombre: string; proyeccion: unknown }[] }).casos;

describe("la tarjeta que se lee del paquete", () => {
  for (const c of CASOS) {
    it(`${c.nombre}: se lee igual que la escribe R y se dibuja`, () => {
      const t = normalizarTarjetaPublicada(c.proyeccion);
      expect(JSON.parse(JSON.stringify(t))).toStrictEqual(c.proyeccion);
      expect(vistaDeLaTarjeta(t as TarjetaDibujable).total.nombre).toBe("Total");
    });
  }

  it("tolera lo que falte sin inventarlo: sin cifras queda sin cifras", () => {
    const t = normalizarTarjetaPublicada({ modo: "por", estado: "ninguna", grupos: [{ codigo: "1" }] });
    expect(t).toMatchObject({ variable: null, total: { valor: null, base: null }, grupos: [{ codigo: "1", valor: null, diferencia: null, marca: null }], lineas: [], avisos: [], omitidos: [] });
    const v = vistaDeLaTarjeta(t as TarjetaDibujable);
    expect(v.total.barra.valor).toBe("");
    expect(v.secciones[0].filas[0]).toMatchObject({ diferencia: "", marca: null });
  });

  it("sin un modo o un estado que conozca, o sin objeto, no hay tarjeta", () => {
    expect(normalizarTarjetaPublicada({ modo: "otro", estado: "ninguna" })).toBeNull();
    expect(normalizarTarjetaPublicada({ modo: "por", estado: "raro" })).toBeNull();
    expect(normalizarTarjetaPublicada(null)).toBeNull();
    expect(normalizarTarjetaPublicada([])).toBeNull();
  });

  it("una marca o un motivo que no conoce queda sin marca, nunca con otra", () => {
    const t = normalizarTarjetaPublicada({ modo: "por", estado: "con_marcas", grupos: [{ codigo: "1", marca: "*", motivo: "nuevo", valor: "0.5" }] });
    expect(t?.grupos[0]).toMatchObject({ marca: null, motivo: null, valor: null });
  });
});

describe("las fichas de la tarjeta guardada", () => {
  const n: NombresDeLaTarjeta = {
    pregunta: (v) => ({ L_sit: "Situación laboral", E_dist: "Distrito", E_sex: "Sexo", E_niv: "Nivel" })[v] ?? v,
    opcion: () => null,
    grupos: () => ["E_dist", "L_sit", "E_sex"],
    opciones: () => [],
  };

  it("los grupos que ofrece el tablero, sin la propia pregunta, con el elegido", () => {
    expect(fichasDeLaEscena(D, n, null)).toEqual({
      grupos: [{ por: "E_dist", texto: "Distrito", causa: null }, { por: "E_sex", texto: "Sexo", causa: null }],
      elegida: "E_dist",
      otras: [],
      otra: null,
    });
  });

  it("el grupo guardado se ve aunque el tablero ya no lo ofrezca", () => {
    expect(fichasDeLaEscena({ ...D, por: "E_niv" }, n, null).grupos.map((g) => g.texto)).toEqual(["Distrito", "Sexo", "Nivel"]);
    expect(fichasDeLaEscena({ ...D, por: "total" }, n, null).grupos).toHaveLength(2);
  });

  it("la otra respuesta se nombra con el rótulo del motor si quien monta no sabe las opciones", () => {
    const t = { etiqueta: "Empleo formal", etiqueta_otra: "Empleo informal" } as TarjetaDibujable;
    expect(fichasDeLaEscena({ ...D, otra: "2" }, n, t).otras).toEqual([{ codigo: "2", etiqueta: "Empleo informal" }]);
    expect(opcionDeLaEscena(D, n, t)).toEqual({ etiqueta: "Empleo formal", pregunta: "Situación laboral" });
  });
});
