/**
 * Las herramientas de la esfera sobre un gráfico en foco, armadas con las fichas reales del arnés en vivo: cuáles hay y en
 * qué orden, cuáles se apagan con su causa (no desaparecen), qué cambia cada una y la última usada primero.
 */
import { describe, expect, it, vi } from "vitest";

import { ESCENAS_VIVAS, FUENTE_VIVA, TABLERO_VIVO } from "../../arnes/vivoDelArnes";
import { escenaDelPaso } from "../../escenas/escenaDelPaso";
import { rotuloPropioDelFiltro } from "../../modelo/bases";
import { conComparar, conFiltro, conResaltada, preguntasEnVivo, SIN_VIVO, type ContextoEnVivo } from "../../modelo/consultasEnVivo";
import { PASO_DEL_GUION, type Condiciones, type Disposicion } from "../../modelo/exploracion";
import type { Celda, Escena, Resultado, Tablero } from "../../modelo/tipos";
import { condicionesDeLasFichas, modeloDeFichas, type FichaDeFoco } from "../fichas/modeloDeFichas";
import type { HechoDelMenu } from "../opcion/modeloDelMenu";
import {
  accionesDeLaEsfera,
  CAUSA_NADA_QUE_QUITAR,
  CAUSA_SIN_COMPARACION_FORMA,
  mayorDelResultado,
  opcionesDelResultado,
  type EntradaDeAcciones,
} from "./accionesDeLaEsfera";
import type { AccionDeEsfera } from "./tiposDeLaEsfera";

const TABLERO: Tablero = { ...TABLERO_VIVO, cortes: { ...TABLERO_VIVO.cortes, variables: ["E_dist", "E_sex", "E_niv"] } };
const preguntas = new Map(preguntasEnVivo(FUENTE_VIVA.variables, (v) => rotuloPropioDelFiltro(TABLERO, v) ?? "").map((p) => [p.variable, p]));
const ctx: ContextoEnVivo = { tablero: TABLERO, recorrido: TABLERO.recorridos[0], activa: null, preguntas, nombreDe: (b) => preguntas.get(b.consulta?.variables[0] ?? "")?.nombre ?? b.id };
const escena = (id: string): Escena => ESCENAS_VIVAS.find((e) => e.id === id) as Escena;
const FOCO_LAB: Disposicion = { tipo: "foco", clave: "u~b_lab" };
const fichas = (condiciones: Condiciones = SIN_VIVO, disposicion: Disposicion = FOCO_LAB): FichaDeFoco[] =>
  modeloDeFichas({ ctx, escena: escena("s-vivienda"), vista: escenaDelPaso(ctx, escena("s-vivienda"), { ...PASO_DEL_GUION, condiciones, disposicion }, 1) });
const MUJER = { variable: "E_sex", codigo: "2" };
const MAYOR = { resaltada: { bloque: "b_lab", variable: "L_sit", codigo: "1" }, etiqueta: "Empleo formal" };

function armar(cambios: Partial<EntradaDeAcciones> = {}, condiciones: Condiciones = SIN_VIVO) {
  const hechos: HechoDelMenu[] = [];
  const otras = { escena: vi.fn(), guardar: vi.fn(), uno: vi.fn() };
  const l = accionesDeLaEsfera({
    nivel: "foco",
    fichas: fichas(condiciones),
    hacer: (h) => hechos.push(h),
    forma: null,
    mayor: MAYOR,
    unSolo: null,
    escenaCompleta: otras.escena,
    guardar: { hacer: otras.guardar, causa: null },
    ...cambios,
  });
  return { l, hechos, otras };
}
const de = (l: readonly AccionDeEsfera[], id: string): AccionDeEsfera => {
  const a = l.find((x) => x.id === id);
  if (!a) throw new Error(`no está ${id}: ${l.map((x) => x.id).join()}`);
  return a;
};
const estadoDe = (h: HechoDelMenu | undefined): Condiciones => {
  if (h?.tipo !== "estado") throw new Error("no es un estado");
  return h.estado;
};

describe("qué herramientas hay", () => {
  it("en el orden del prototipo; las que no se pueden, apagadas con su causa", () => {
    const { l } = armar();
    expect(l.map((a) => a.id)).toEqual(["comparar", "forma", "dos", "total", "filtro", "resaltar", "guardar", "alTotal", "escena"]);
    expect(l.map((a) => a.rotulo)).toEqual(["Comparar por", "Ver como", "Dos gráficos", "Frente al total", "Filtro", "Resaltar el mayor", "Guardar como escena", "Volver al total", "Escena completa"]);
    expect(de(l, "forma").causa).toBe(CAUSA_SIN_COMPARACION_FORMA);
    expect(de(l, "alTotal").causa).toBe(CAUSA_NADA_QUE_QUITAR);
    expect(de(l, "alTotal").hacer).toBeUndefined();
    expect(de(l, "comparar").causa).toBeNull();
  });
  it("la última usada va primero; las demás conservan su orden", () => {
    const { l } = armar({ ultima: "filtro" });
    expect(l.map((a) => a.id)).toEqual(["filtro", "comparar", "forma", "dos", "total", "resaltar", "guardar", "alTotal", "escena"]);
  });
  it("en dos gráficos, Un solo gráfico en lugar de Dos gráficos", () => {
    const uno = vi.fn();
    const { l } = armar({ nivel: "dos", unSolo: uno });
    expect(de(l, "dos").rotulo).toBe("Un solo gráfico");
    de(l, "dos").hacer?.();
    expect(uno).toHaveBeenCalledOnce();
  });
});

describe("qué hace cada una", () => {
  it("Comparar por abre el segundo nivel con las preguntas; elegir una compara", () => {
    const { l, hechos } = armar();
    const sub = de(l, "comparar").sub?.() ?? [];
    // Los filtros del tablero primero; después, las demás preguntas.
    expect(sub.slice(0, 3).map((a) => a.rotulo)).toEqual(["Distrito", "Sexo", "Nivel educativo"]);
    sub[1].hacer?.();
    expect(estadoDe(hechos[0]).comparar).toBe("E_sex");
  });
  it("Filtro lleva a las preguntas y cada una a sus opciones", () => {
    const { l, hechos } = armar();
    const preguntas = de(l, "filtro").sub?.() ?? [];
    const sexo = preguntas.find((a) => a.rotulo === "Sexo");
    const mujer = sexo?.sub?.().find((a) => a.rotulo === "Mujer");
    mujer?.hacer?.();
    expect(estadoDe(hechos[0]).filtro).toEqual([MUJER]);
  });
  it("con un filtro puesto, Filtro lo ofrece para cambiarlo o quitarlo y deja Otro filtro", () => {
    const { l } = armar({}, conFiltro(SIN_VIVO, MUJER));
    expect((de(l, "filtro").sub?.() ?? []).map((a) => a.rotulo)).toEqual(["Sexo: Mujer", "Otro filtro"]);
  });
  it("Resaltar el mayor resalta su opción; con algo resaltado, lo quita", () => {
    const { l, hechos } = armar();
    de(l, "resaltar").hacer?.();
    expect(estadoDe(hechos[0]).resaltada).toEqual(MAYOR.resaltada);
    const conUna = armar({}, conResaltada(SIN_VIVO, { bloque: "b_lab", variable: "L_sit", codigo: "2" }));
    expect(de(conUna.l, "resaltar").rotulo).toBe("Quitar el resaltado");
    de(conUna.l, "resaltar").hacer?.();
    expect(estadoDe(conUna.hechos[0]).resaltada ?? null).toBeNull();
  });
  it("Resaltar el mayor sin una opción mayor se apaga con su causa", () => {
    const { l } = armar({ mayor: { causa: "Las cifras del gráfico todavía no llegan." } });
    expect(de(l, "resaltar").causa).toBe("Las cifras del gráfico todavía no llegan.");
    expect(de(l, "resaltar").hacer).toBeUndefined();
  });
  it("comparando: Quitar la comparación y Volver al total, que quita comparación, filtro y resaltado de una vez", () => {
    const c = conResaltada(conFiltro(conComparar(SIN_VIVO, "E_niv"), MUJER), { bloque: "b_lab", variable: "L_sit", codigo: "1" });
    const { l, hechos } = armar({}, c);
    expect(l.map((a) => a.id)).toContain("quitar");
    de(l, "quitar").hacer?.();
    expect(estadoDe(hechos[0]).comparar).toBeNull();
    de(l, "alTotal").hacer?.();
    const fin = estadoDe(hechos[1]);
    expect([fin.comparar, fin.filtro, fin.resaltada ?? null, fin.conTotal]).toEqual([null, [], null, false]);
  });
  it("Escena completa y Guardar como escena llaman a lo suyo", () => {
    const { l, otras } = armar();
    de(l, "escena").hacer?.();
    de(l, "guardar").hacer?.();
    expect(otras.escena).toHaveBeenCalledOnce();
    expect(otras.guardar).toHaveBeenCalledOnce();
  });
  it("cada herramienta que cambia algo dice hacia dónde viaja", () => {
    const lugar = { left: 0, top: 0, right: 10, bottom: 10 };
    const pedidos: string[] = [];
    const { l } = armar({ lugarDe: (x) => (pedidos.push(x), lugar) });
    expect(de(l, "total").destino?.()).toEqual(lugar);
    expect(de(l, "resaltar").destino?.()).toEqual(lugar);
    (de(l, "comparar").sub?.() ?? [])[0].destino?.();
    expect(pedidos).toEqual(["total", "grafico", "comparar"]);
  });
});

describe("las condiciones del paso, leídas de las fichas", () => {
  it("la ficha del total las lleva conmutadas: conmutarla otra vez las devuelve", () => {
    for (const c of [SIN_VIVO, conFiltro(SIN_VIVO, MUJER), conComparar(SIN_VIVO, "E_niv"), { ...conFiltro(SIN_VIVO, MUJER), conTotal: true }]) {
      const leidas = condicionesDeLasFichas(fichas(c));
      expect(leidas).toEqual({ ...c, conTotal: "conTotal" in c && c.conTotal === true });
    }
    expect(condicionesDeLasFichas([])).toBeNull();
  });
});

describe("la opción mayor de un resultado", () => {
  const celda = (codigo: string | null, valor: number | null, cambios: Partial<Celda> = {}): Celda => ({
    codigo,
    etiqueta: `op ${codigo}`,
    segmento_codigo: null,
    segmento_etiqueta: null,
    valor,
    n: 10,
    denominador: 100,
    estado: "publicable",
    estado_crudo: null,
    valor_total: null,
    diferencia: null,
    ...cambios,
  });
  const res = (celdas: Celda[]) => ({ celdas }) as unknown as Resultado;
  it("la de cifra mayor entre las publicables sin grupo; sin ninguna, nada", () => {
    const r = res([celda("1", 0.2), celda("2", 0.5), celda("3", 0.7, { segmento_codigo: "x" }), celda("4", 0.9, { estado: "suprimida" }), celda(null, 0.95)]);
    expect(mayorDelResultado(r)?.codigo).toBe("2");
    expect(opcionesDelResultado(r)).toBe(2);
    expect(mayorDelResultado(res([]))).toBeNull();
    expect(mayorDelResultado(null)).toBeNull();
  });
});
