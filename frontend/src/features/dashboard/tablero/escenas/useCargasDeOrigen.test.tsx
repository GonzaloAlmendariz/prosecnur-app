// @vitest-environment happy-dom
/**
 * Cifras de una escena desde el origen del paquete: gráficos propios por estado y comparaciones guardadas.
 * Cada guardia lleva el caso que la pone en rojo: otro filtro, otra pregunta, otro lado, archivo ausente.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bloqueDePrueba, resultadoDePrueba } from "../bloques/pruebaDeBloques";
import { bloqueComparado } from "../modelo/consultaComparada";
import type { Bloque, Escena, Filtro, Pagina } from "../modelo/tipos";
import { PAGINA_DE_PROPIOS, type GrupoDeCarga } from "./entradas";
import type { CargasDeGrupos } from "./fuente";
import {
  cargasDePropios,
  crearUseCargasDeOrigen,
  elegirComparacion,
  recorridoDeGrupoPropio,
  SIN_ESTE_FILTRO,
  ubicarComparacion,
  type ComparacionPublicada,
  type OrigenDeEscenas,
  type PropiosLeidos,
} from "./useCargasDeOrigen";

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const SJL: Filtro = { variable: "M5_district", codigo: "sjl" };
const CHO: Filtro = { variable: "M5_district", codigo: "chorrillos" };

const pagina = (id: string, bloques: Bloque[]): Pagina => ({ id, nombre: "", icono: "", base_datos: null, filtro: null, bloques });
const propio = bloqueDePrueba("barras", { variables: ["M3_edu"] }, {}, "g_prop");
const barras = bloqueDePrueba("barras", { variables: ["A1_leg"] }, {}, "barras_3");

const escena = (id: string, comparar: string | null, filtro: Filtro[], entradas: { bloque: string; lado: "a" | "b" | null; filtro?: Filtro[] }[]): Escena => ({
  id,
  clase: null,
  encuadre: { pagina: "panorama", bloques: entradas.map((e) => ({ bloque: e.bloque, lado: e.lado, filtro: e.filtro ?? [], forma: null, item: null, tramo: null })), principal: null },
  composicion: "uno-ancho",
  division: null,
  antetitulo: "",
  titular: "",
  subtitulo: "",
  apoyo: "",
  puntos: [],
  alinear: null,
  lectura: "",
  elementos: [],
  estado: { filtro, resaltada: null, comparar, diferencias: null },
  movimiento: { llegada: null, por_partes: null, segundos: null },
  saltar_sin_cifra: false,
  nota: "",
});
const recorrido = {
  id: "r1",
  pasos: [
    { id: "e12", escena: escena("e12", "E2_sex", [], [{ bloque: "barras_3", lado: "a", filtro: [SJL] }, { bloque: "barras_3", lado: "b", filtro: [CHO] }]) },
    { id: "e13", escena: escena("e13", "E2_sex", [], [{ bloque: "barras_3", lado: null }]) },
    { id: "e14", escena: escena("e14", null, [], [{ bloque: "g_prop", lado: null }]) },
  ],
};

const grupoComparado = (filtro: Filtro[], comparar = "E2_sex", bloque: Bloque = barras): GrupoDeCarga => ({
  clave: `panorama|c|${filtro.map((f) => `${f.variable}=${f.codigo}`).join("+")}`,
  pagina: pagina("panorama", [bloqueComparado(bloque, comparar)]),
  filtro,
  propio: false,
  comparado: true,
});
const grupoPropio = (filtro: Filtro[]): GrupoDeCarga => ({
  clave: `${PAGINA_DE_PROPIOS}|s|${filtro.map((f) => `${f.variable}=${f.codigo}`).join("+")}`,
  pagina: pagina(`${PAGINA_DE_PROPIOS}:r1`, [propio]),
  filtro,
  propio: true,
  comparado: false,
});

const res = (base: number, corte: Filtro[] = []) => resultadoDePrueba("frecuencia", base, [["1", "Sí", 0.5, base / 2, "publicable"]], corte);
const comparacion = (lado: "a" | "b" | null, base: number, comparar = "E2_sex", corte: Filtro[] = []): ComparacionPublicada => ({ bloque: "barras_3", lado, comparar, via: "cruce", parte: null, corte, resultado: res(base, corte) });

describe("piezas puras de la lectura de recorridos", () => {
  it("el recorrido de un grupo de gráficos propios sale de su página; un grupo de página no tiene", () => {
    expect(recorridoDeGrupoPropio(grupoPropio([]))).toBe("r1");
    expect(recorridoDeGrupoPropio(grupoComparado([]))).toBeNull();
  });

  it("ubica la escena y el lado de una comparación por bloque, pregunta y filtro", () => {
    expect(ubicarComparacion(recorrido, [], bloqueComparado(barras, "E2_sex"))).toEqual({ escena: "e13", lado: null, comparar: "E2_sex" });
    expect(ubicarComparacion(recorrido, [SJL], bloqueComparado(barras, "E2_sex"))).toEqual({ escena: "e12", lado: "a", comparar: "E2_sex" });
    expect(ubicarComparacion(recorrido, [CHO], bloqueComparado(barras, "E2_sex"))).toEqual({ escena: "e12", lado: "b", comparar: "E2_sex" });
  });

  it("no ubica otra pregunta, otro filtro ni un bloque que ninguna escena compara", () => {
    expect(ubicarComparacion(recorrido, [], bloqueComparado(barras, "M3_edu"))).toBeNull();
    expect(ubicarComparacion(recorrido, [{ variable: "M5_district", codigo: "ate" }], bloqueComparado(barras, "E2_sex"))).toBeNull();
    expect(ubicarComparacion(recorrido, [], bloqueComparado(propio, "E2_sex"))).toBeNull();
    // Un bloque sin comparar no tiene pregunta de comparar.
    expect(ubicarComparacion(recorrido, [], barras)).toBeNull();
  });

  it("elige el resultado por bloque, lado y pregunta", () => {
    const lista = [comparacion("a", 10), comparacion("b", 20), comparacion(null, 30), comparacion(null, 40, "M3_edu")];
    const u = (lado: "a" | "b" | null, comparar = "E2_sex") => ({ escena: "e12", lado, comparar });
    expect(elegirComparacion(lista, u("a"), "barras_3")?.resultado?.base).toBe(10);
    expect(elegirComparacion(lista, u("b"), "barras_3")?.resultado?.base).toBe(20);
    expect(elegirComparacion(lista, u(null), "barras_3")?.resultado?.base).toBe(30);
    expect(elegirComparacion(lista, u(null, "M3_edu"), "barras_3")?.resultado?.base).toBe(40);
    // Rojo: otro bloque, otro lado sin entrada u otra pregunta no devuelven la cifra de un vecino.
    expect(elegirComparacion(lista, u(null), "otro")).toBeUndefined();
    expect(elegirComparacion([comparacion("a", 10)], u("b"), "barras_3")).toBeUndefined();
    expect(elegirComparacion([comparacion("a", 10)], u("a", "M4"), "barras_3")).toBeUndefined();
  });

  it("un bloque propio que falta con filtro dice que no está con ese filtro; sin filtro, que no se publicó", () => {
    const g = grupoPropio([SJL]).pagina;
    const faltan = (corte: Filtro[]): PropiosLeidos => ({ resultados: {}, faltan: new Map([["g_prop", corte]]) });
    expect(cargasDePropios(g, faltan([SJL])).g_prop).toEqual(SIN_ESTE_FILTRO);
    expect(cargasDePropios(g, faltan([])).g_prop).toEqual({ estado: "no_publicado" });
    expect(cargasDePropios(g, { resultados: { g_prop: res(5) }, faltan: new Map() }).g_prop).toMatchObject({ estado: "listo" });
  });
});

/** Monta el hook y devuelve lo último que entregó. */
async function leer(origen: OrigenDeEscenas, grupos: readonly GrupoDeCarga[], r: typeof recorrido | null = recorrido) {
  const useCargas = crearUseCargasDeOrigen(origen, r);
  const ultimo: { v: CargasDeGrupos | null } = { v: null };
  function Sonda({ g }: { g: readonly GrupoDeCarga[] }) {
    ultimo.v = useCargas(g);
    return null;
  }
  await act(async () => root.render(<Sonda g={grupos} />));
  await act(async () => {
    await Promise.resolve();
  });
  return {
    ultimo,
    reponer: (g: readonly GrupoDeCarga[]) => act(async () => root.render(<Sonda g={g} />)),
  };
}

const origenBase: OrigenDeEscenas = { resultadosDePagina: async () => ({}) };

describe("hook de cargas desde el paquete", () => {
  it("gráficos propios: pide el recorrido con el filtro del grupo y entrega su resultado", async () => {
    const pedidos: { recorrido: string; filtro: Filtro[] }[] = [];
    const origen: OrigenDeEscenas = {
      ...origenBase,
      resultadosDePropios: async (rec, pag, filtro) => {
        pedidos.push({ recorrido: rec, filtro: [...filtro] });
        return { resultados: { [pag.bloques[0].id]: res(77, [...filtro]) }, faltan: new Map() };
      },
    };
    const g = grupoPropio([SJL]);
    const { ultimo } = await leer(origen, [g]);
    expect(pedidos).toEqual([{ recorrido: "r1", filtro: [SJL] }]);
    expect(ultimo.v?.porGrupo[g.clave].g_prop).toMatchObject({ estado: "listo", resultado: { base: 77 } });
    expect(ultimo.v?.calculando).toBe(false);
  });

  it("gráficos propios: al cambiar el filtro pide el estado nuevo y no deja la cifra del anterior", async () => {
    const origen: OrigenDeEscenas = {
      ...origenBase,
      resultadosDePropios: async (_r, pag, filtro) => ({ resultados: { [pag.bloques[0].id]: res(filtro.length ? 11 : 99, [...filtro]) }, faltan: new Map() }),
    };
    const sin = grupoPropio([]);
    const con = grupoPropio([SJL]);
    const { ultimo, reponer } = await leer(origen, [sin]);
    expect(ultimo.v?.porGrupo[sin.clave].g_prop).toMatchObject({ resultado: { base: 99 } });
    await reponer([con]);
    await act(async () => {
      await Promise.resolve();
    });
    expect(ultimo.v?.porGrupo[con.clave].g_prop).toMatchObject({ estado: "listo", resultado: { base: 11 } });
  });

  it("gráficos propios: un archivo ausente se declara y no rompe el otro grupo de la escena", async () => {
    const origen: OrigenDeEscenas = {
      resultadosDePagina: async (p) => Object.fromEntries(p.bloques.map((b) => [b.id, res(5)])),
      resultadosDePropios: async (_r, pag) => ({ resultados: {}, faltan: new Map([[pag.bloques[0].id, [SJL]]]) }),
    };
    const delPaquete = { clave: "panorama|s|", pagina: pagina("panorama", [barras]), filtro: [], propio: false, comparado: false } satisfies GrupoDeCarga;
    const g = grupoPropio([SJL]);
    const { ultimo } = await leer(origen, [delPaquete, g]);
    expect(ultimo.v?.porGrupo[g.clave].g_prop).toEqual(SIN_ESTE_FILTRO);
    expect(ultimo.v?.porGrupo[delPaquete.clave].barras_3).toMatchObject({ estado: "listo" });
  });

  it("gráficos propios: un error del origen queda en ese grupo", async () => {
    const origen: OrigenDeEscenas = { ...origenBase, resultadosDePropios: async () => Promise.reject(new Error("El archivo respondió 500.")) };
    const g = grupoPropio([]);
    const { ultimo } = await leer(origen, [g]);
    expect(ultimo.v?.porGrupo[g.clave].g_prop).toEqual({ estado: "error", mensaje: "El archivo respondió 500." });
  });

  it("comparación: lee el archivo de la escena que la guardó y elige el lado del grupo", async () => {
    const pedidas: string[] = [];
    const origen: OrigenDeEscenas = {
      ...origenBase,
      comparacionesDeEscena: async (_r, escenaId) => {
        pedidas.push(escenaId);
        return [comparacion("a", 10, "E2_sex", [SJL]), comparacion("b", 20, "E2_sex", [CHO]), comparacion(null, 30)];
      },
    };
    const a = grupoComparado([SJL]);
    const b = grupoComparado([CHO]);
    const { ultimo } = await leer(origen, [a, b]);
    expect(ultimo.v?.porGrupo[a.clave].barras_3).toMatchObject({ estado: "listo", resultado: { base: 10 } });
    expect(ultimo.v?.porGrupo[b.clave].barras_3).toMatchObject({ estado: "listo", resultado: { base: 20 } });
    expect(new Set(pedidas)).toEqual(new Set(["e12"]));
  });

  it("comparación: un filtro que ninguna escena guardó dice 'No disponible con este filtro', no la cifra de otro", async () => {
    let lecturas = 0;
    const origen: OrigenDeEscenas = {
      ...origenBase,
      comparacionesDeEscena: async () => {
        lecturas += 1;
        return [comparacion(null, 30)];
      },
    };
    const g = grupoComparado([{ variable: "M5_district", codigo: "ate" }]);
    const { ultimo } = await leer(origen, [g]);
    expect(ultimo.v?.porGrupo[g.clave].barras_3).toEqual(SIN_ESTE_FILTRO);
    expect(lecturas).toBe(0);
  });

  it("comparación: una cifra guardada con otro corte que el del grupo no se muestra", async () => {
    // La escena declara el filtro de Chorrillos pero el archivo trae la cifra del total: no se la presenta como suya.
    const g = grupoComparado([CHO]);
    const { ultimo } = await leer({ ...origenBase, comparacionesDeEscena: async () => [comparacion("b", 20, "E2_sex", [])] }, [g]);
    expect(ultimo.v?.porGrupo[g.clave].barras_3).toEqual(SIN_ESTE_FILTRO);
  });

  it("comparación: el archivo ausente es no_publicado; el archivo sin el bloque, no disponible con ese filtro", async () => {
    const g = grupoComparado([]);
    const ausente = await leer({ ...origenBase, comparacionesDeEscena: async () => null }, [g]);
    expect(ausente.ultimo.v?.porGrupo[g.clave].barras_3).toEqual({ estado: "no_publicado" });
    const sinBloque = await leer({ ...origenBase, comparacionesDeEscena: async () => [comparacion(null, 5, "M3_edu")] }, [g]);
    expect(sinBloque.ultimo.v?.porGrupo[g.clave].barras_3).toEqual(SIN_ESTE_FILTRO);
  });

  it("un origen sin lectura de recorridos deja propios y comparaciones como no_publicado", async () => {
    const p = grupoPropio([]);
    const c = grupoComparado([]);
    const { ultimo } = await leer(origenBase, [p, c]);
    expect(ultimo.v?.porGrupo[p.clave].g_prop).toEqual({ estado: "no_publicado" });
    expect(ultimo.v?.porGrupo[c.clave].barras_3).toEqual({ estado: "no_publicado" });
  });
});
