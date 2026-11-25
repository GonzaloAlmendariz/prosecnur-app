/**
 * Fila de cifras mixta al comparar (revisión metodológica del 2026-11-24, M1). Cada ítem de porcentaje o de promedio
 * de escala sale del cruce, como las barras y la tarjeta; solo los ítems de media numérica o conteo se piden grupo por
 * grupo. Caso del revisor sobre `acnur_acg` con una exclusión en Cruces: el mismo porcentaje salía 50.94 % en la fila
 * (grupo por grupo, base 640) y 47.96 % en las barras (cruce, base 538).
 */
import { describe, expect, it } from "vitest";

import { idDelGrupo, idDelItem, type GrupoEnumerado } from "../bloques/comparado/porPartes";
import { filaComparada } from "../bloques/comparado/cifrasDeLaFila";
import type { ListoPorPartes } from "../bloques/comparado/formaPorPartes";
import { viaDeComparar } from "../modelo/consultaComparada";
import type { Celda, EntradaDeEncuadre, Escena, Resultado, Tablero } from "../modelo/tipos";
import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import { escenasDelRecorrido, resolverEscena } from "./entradas";

const t0 = tableroDePrueba();
const r = t0.recorridos[0];
const base = escenasDelRecorrido(t0, r).find((e) => e.id === "e_dos_lado") as Escena;
const t: Tablero = { ...t0, paginas: t0.paginas.map((p) => ({ ...p, filtro: null })) };
const entrada = (bloque: string): EntradaDeEncuadre => ({ bloque, lado: null, filtro: [], forma: null, item: null, tramo: null });
const escena = (comparar: string): Escena => ({ ...base, estado: { ...base.estado, comparar, filtro: [] }, encuadre: { ...base.encuadre, bloques: [entrada("b_cifras")] } });
const SEXO: GrupoEnumerado[] = [
  { codigo: "1", etiqueta: "Hombre", n: 641 },
  { codigo: "2", etiqueta: "Mujer", n: 640 },
];
const enVivo = { gruposDe: (v: string) => (v === "M2_sexo" ? SEXO : null) };

describe("M1: la fila mixta pide cada ítem por su vía", () => {
  it("la fila con un conteo y dos porcentajes no va entera grupo por grupo", () => {
    const fila = t.paginas[0].bloques.find((b) => b.id === "b_cifras")!;
    expect(viaDeComparar(fila)).toBe("items");
  });

  it("los porcentajes, del cruce del ítem; el conteo, una consulta por grupo con solo ese ítem", () => {
    const y = resolverEscena(t, r, escena("M2_sexo"), enVivo);
    const x = y.entradas[0];
    expect(x.comparado).toBe(true);
    const bloqueDe = (lugar: { grupo: string; bloque: string }) => y.grupos.find((g) => g.clave === lugar.grupo)?.pagina.bloques.find((b) => b.id === lugar.bloque);
    const partes = x.porPartes?.partes ?? [];
    const delCruce = partes.filter((p) => p.lugar.bloque.includes("#"));
    expect(delCruce.map((p) => p.lugar.bloque)).toEqual([idDelItem("b_cifras", "i_mujeres"), idDelItem("b_cifras", "i_confianza")]);
    for (const p of delCruce) expect(bloqueDe(p.lugar)?.consulta?.cruce).toBe("M2_sexo");
    const porGrupo = partes.filter((p) => p.lugar.bloque.includes("@"));
    expect(porGrupo.map((p) => p.lugar.bloque)).toEqual([idDelGrupo("b_cifras", "1"), idDelGrupo("b_cifras", "2")]);
    for (const p of porGrupo) {
      const q = bloqueDe(p.lugar)?.consulta;
      expect(q?.items.map((it) => it.id)).toEqual(["i_casos"]);
      expect(q?.filtro?.variable).toBe("M2_sexo");
    }
    expect(x.porPartes?.itemsPorGrupo).toEqual(["i_casos"]);
  });
});

// --- Lo que se dibuja: el porcentaje del cruce, y las dos bases dichas en la cabecera -----------------------------

const celda = (c: Partial<Celda>): Celda => ({ codigo: null, etiqueta: "", segmento_codigo: null, segmento_etiqueta: null, valor: null, n: null, denominador: null, estado: "publicable", estado_crudo: null, valor_total: null, diferencia: null, ...c });
const res = (r0: Partial<Resultado>): Resultado => ({ medida: "frecuencia", variables: [], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: null, base: null, avisos: [], celdas: [], partes: [], grupos: [], total: null, codigos: [], ...r0 });

const ITEMS = [
  { id: "i_leg", medida: "frecuencia" as const, variables: ["A1_leg"], codigo: "4" },
  { id: "i_edad", medida: "media" as const, variables: ["E1_age"], codigo: null },
];
const fila = { ...t.paginas[0].bloques.find((b) => b.id === "b_cifras")!, consulta: { ...t.paginas[0].bloques.find((b) => b.id === "b_cifras")!.consulta!, items: ITEMS } };
// Cruce del ítem de porcentaje, sobre la base de Cruces (538 y 533).
const cruceLeg = res({
  medida: "cruce",
  variables: ["A1_leg"],
  cruce: "E2_sex",
  base: 1071,
  celdas: [
    celda({ codigo: "4", etiqueta: "De acuerdo", segmento_codigo: "1", segmento_etiqueta: "Hombre", valor: 0.4822, denominador: 533 }),
    celda({ codigo: "4", etiqueta: "De acuerdo", segmento_codigo: "2", segmento_etiqueta: "Mujer", valor: 0.4796, denominador: 538 }),
  ],
});
// La media de cada grupo, grupo por grupo, sobre la base analítica (641 y 640).
const grupoEdad = (valor: number, n: number) => res({ medida: "conteo", base: n, partes: [{ clave: "i_edad", resultado: res({ medida: "media", variables: ["E1_age"], base: n, celdas: [celda({ codigo: "media", etiqueta: "Media", valor, denominador: n })] }) }] });
const total = res({
  medida: "conteo",
  base: 1283,
  partes: [
    { clave: "i_leg", resultado: res({ variables: ["A1_leg"], base: 1283, celdas: [celda({ codigo: "4", etiqueta: "De acuerdo", valor: 0.5075, denominador: 1283 })] }) },
    { clave: "i_edad", resultado: res({ medida: "media", variables: ["E1_age"], base: 1283, celdas: [celda({ codigo: "media", etiqueta: "Media", valor: 41.9, denominador: 1283 })] }) },
  ],
});
const junta = res({
  medida: "conteo",
  base: 1283,
  partes: [
    { clave: "i_leg", resultado: cruceLeg },
    { clave: "@1", resultado: grupoEdad(42.2, 641) },
    { clave: "@2", resultado: grupoEdad(41.6, 640) },
  ],
});
const listo: ListoPorPartes = {
  pedido: {
    via: "items",
    comparar: "E2_sex",
    partes: [
      { clave: "i_leg", etiqueta: "i_leg", lugar: { grupo: "g", bloque: "b_cifras#i_leg" } },
      { clave: "@1", etiqueta: "Hombre", lugar: { grupo: "g", bloque: "b_cifras@1" } },
      { clave: "@2", etiqueta: "Mujer", lugar: { grupo: "g", bloque: "b_cifras@2" } },
    ],
    itemsPorGrupo: ["i_edad"],
    sinCasos: [],
    fuera: 0,
    conCasos: 2,
  },
  junta,
  grupos: [],
  sinCasos: [],
  total,
};

describe("M1: lo que dibuja la fila mixta", () => {
  it("el porcentaje de Mujer es el del cruce (47.96 %, base 538), el de las barras; la media, la del grupo", () => {
    const f = filaComparada(fila, listo, { suprimir: 5, insuficiente: 30 });
    const mujer = f.grupos.findIndex((g) => g.codigo === "2");
    const leg = f.filas.find((x) => x.item.id === "i_leg")!;
    expect(leg.grupos[mujer].c?.valor).toBe(0.4796);
    const edad = f.filas.find((x) => x.item.id === "i_edad")!;
    expect(edad.grupos[mujer].c?.valor).toBe(41.6);
  });

  it("las dos bases de cada grupo se dicen en su cabecera y en una nota, nunca en silencio", () => {
    const f = filaComparada(fila, listo, { suprimir: 5, insuficiente: 30 });
    const mujer = f.grupos.find((g) => g.codigo === "2")!;
    expect([mujer.base, mujer.baseHasta]).toEqual([538, 640]);
    expect(f.notaDeBases).toBe("En cada grupo, las cifras tienen bases distintas (de 533 a 641 casos en Hombre).");
  });

  it("sin bases distintas no hay nota", () => {
    const iguales: ListoPorPartes = { ...listo, junta: { ...junta, partes: [{ clave: "i_leg", resultado: cruceLeg }, { clave: "@1", resultado: grupoEdad(42.2, 533) }, { clave: "@2", resultado: grupoEdad(41.6, 538) }] } };
    expect(filaComparada(fila, iguales, { suprimir: 5, insuficiente: 30 }).notaDeBases).toBeNull();
  });
});
