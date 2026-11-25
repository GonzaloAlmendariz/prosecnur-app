/**
 * El pedido comparado contra los casos compartidos con R (contrato comparar-guardar-publicar, 4.2, test 4 de 11.1):
 * `api/tests/testthat/fixtures/tablero/escenas-pedidos-comparados.json`, escrito a mano desde el diseño y el contrato.
 * Cada caso trae el tablero, la página, el bloque, la escena, la entrada y los grupos que enumera la fuente con el corte
 * del bloque; el esperado es lo que pide `pedidoComparado`. Si un lado no da el esperado, se corrige el código.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import type { GrupoEnumerado } from "../bloques/comparado/porPartes";
import { filtrosDelLado } from "../modelo/maquetas";
import type { Bloque, Consulta, Cortes, Filtro, Proteccion, TipoBloque } from "../modelo/tipos";
import { pedidoComparado, type PedidoComparado } from "./pedidoComparado";

type Caso = {
  nombre: string;
  tablero: { proteccion: Proteccion; cortes: Pick<Cortes, "variables" | "cruzar_dos"> };
  pagina: { id: string; filtro: Filtro | null };
  bloque: { id: string; tipo: TipoBloque; consulta: Consulta | null };
  escena: { comparar: string; filtro: Filtro[] };
  entrada: { lado: "a" | "b" | null; filtro: Filtro[]; comparar_grupos: string[] | null; comparar_forma: string | null };
  categorias: Record<string, GrupoEnumerado[]>;
  esperado: {
    motivo: string | null;
    via: string | null;
    causa: Record<string, unknown> | null;
    elegidos: string[] | null;
    sin_casos: string[] | null;
    con_casos: number | null;
    corte_de_grupos: Filtro[] | null;
    sustituida: { antes: string; ahora: string } | null;
    partes: { parte: string | null; consulta: Consulta | null; corte?: Filtro[] }[];
    revision?: Record<string, string>;
  };
};

const aqui = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(aqui, "../../../../../..");
const RUTA = path.join(RAIZ, "api/tests/testthat/fixtures/tablero/escenas-pedidos-comparados.json");
const CASOS = (JSON.parse(readFileSync(RUTA, "utf8")) as { casos: Caso[] }).casos;

/** El pedido en la forma del esperado del fixture. */
function comoEsperado(p: PedidoComparado): Omit<Caso["esperado"], "revision"> {
  const vacio = { causa: null, elegidos: null, sin_casos: null, con_casos: null, corte_de_grupos: null, sustituida: null, partes: [] };
  if (p.estado === "sin_comparar") return { ...vacio, motivo: p.motivo, via: null };
  if (p.estado === "causa") return { ...vacio, motivo: null, via: p.via, causa: { ...p.causa } };
  if (p.estado === "esperando" || p.estado === "sin_este_corte") return { ...vacio, motivo: null, via: p.via, causa: { tipo: p.estado } };
  return {
    motivo: null,
    via: p.via,
    causa: null,
    elegidos: p.grupos ? p.grupos.elegidos.map((g) => g.codigo) : null,
    sin_casos: p.grupos ? p.grupos.sinCasos.map((g) => g.codigo) : null,
    con_casos: p.grupos ? p.grupos.conCasos : null,
    corte_de_grupos: p.corteDeGrupos,
    sustituida: p.sustituida,
    partes: p.partes.map((x) => (x.bloque ? { parte: x.parte, consulta: x.bloque.consulta } : { parte: x.parte, consulta: null, corte: x.corte ?? [] })),
  };
}

function pedidoDelCaso(c: Caso): PedidoComparado {
  const bloque: Bloque = { id: c.bloque.id, tipo: c.bloque.tipo, posicion: { col: 0, fila: 0, ancho: 6, alto: 4 }, consulta: c.bloque.consulta, aspecto: {}, interaccion: {}, animacion: {} };
  return pedidoComparado({
    tablero: { proteccion: c.tablero.proteccion, cortes: { ...c.tablero.cortes, formas: {} } },
    pagina: { filtro: c.pagina.filtro },
    bloque,
    comparar: c.escena.comparar,
    filtro: filtrosDelLado(c.escena.filtro, c.entrada.filtro),
    // Los grupos del caso ya están contados con el corte del bloque.
    gruposDe: (variable) => c.categorias[variable] ?? null,
    pedidos: c.entrada.comparar_grupos,
  });
}

describe("pedido comparado: casos compartidos con R", () => {
  it("el fixture trae los casos del contrato", () => {
    expect(CASOS.length).toBeGreaterThanOrEqual(82);
  });

  it.each(CASOS.map((c) => [c.nombre, c] as const))("%s", (_nombre, caso) => {
    // `revision` es el aviso de la revisión de recorridos (contrato 4.4), que da R al armar: el pedido se escribe igual.
    const { revision: _revision, ...esperado } = caso.esperado;
    expect(comoEsperado(pedidoDelCaso(caso))).toEqual(esperado);
  });

  it("los grupos se piden con el corte del bloque", () => {
    const caso = CASOS.find((c) => c.nombre.startsWith("filtro de la entrada sobre otra pregunta en media"));
    expect(caso).toBeDefined();
    if (!caso) return;
    const pedidos: (readonly Filtro[])[] = [];
    const bloque: Bloque = { id: caso.bloque.id, tipo: caso.bloque.tipo, posicion: { col: 0, fila: 0, ancho: 6, alto: 4 }, consulta: caso.bloque.consulta, aspecto: {}, interaccion: {}, animacion: {} };
    pedidoComparado({ tablero: { proteccion: "aviso", cortes: { ...caso.tablero.cortes, formas: {} } }, pagina: { filtro: caso.pagina.filtro }, bloque, comparar: caso.escena.comparar, filtro: filtrosDelLado(caso.escena.filtro, caso.entrada.filtro), gruposDe: (v, corte) => (pedidos.push(corte), caso.categorias[v] ?? null), pedidos: null });
    expect(pedidos).toEqual([caso.esperado.corte_de_grupos]);
  });

  it("sin los grupos todavía, el pedido espera y no dice que no hay grupos", () => {
    const caso = CASOS.find((c) => c.nombre.startsWith("media: una consulta por grupo"));
    if (!caso) throw new Error("falta el caso");
    const bloque: Bloque = { id: "b1", tipo: caso.bloque.tipo, posicion: { col: 0, fila: 0, ancho: 6, alto: 4 }, consulta: caso.bloque.consulta, aspecto: {}, interaccion: {}, animacion: {} };
    const p = pedidoComparado({ tablero: { proteccion: "aviso", cortes: { ...caso.tablero.cortes, formas: {} } }, pagina: null, bloque, comparar: "E2_sex", filtro: [], gruposDe: () => undefined, pedidos: null });
    expect(p).toEqual({ estado: "esperando", via: "grupos" });
  });
});
