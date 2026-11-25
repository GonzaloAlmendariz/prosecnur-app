/** Las distribuciones se piden una vez por pregunta, en tandas, y se olvidan cuando cambian las cifras del estudio. */
import { afterEach, describe, expect, it, vi } from "vitest";

import type { PedidoResolver } from "../../../../../api/dashboardTablero";
import { resultadoDePrueba } from "../../bloques/pruebaDeBloques";
import type { RespuestaResolver } from "../../modelo/tipos";
import { claveDeDistribucion, olvidarDistribuciones, pedirDistribuciones, TANDA, useDistribucionesStore, type PreguntaPedida } from "./distribuciones";

vi.mock("../../../../../api/dashboardTablero", () => ({ apiTableroResolver: vi.fn(() => new Promise(() => undefined)) }));

const r = resultadoDePrueba("frecuencia", 100, [["1", "Sí", 0.6, 60, "publicable"], ["2", "No", 0.4, 40, "publicable"]]);
const respuesta = (consultas: Record<string, typeof r | null>, errores?: RespuestaResolver["errores"]): RespuestaResolver => ({ revision: 1, resultados: {}, consultas: consultas as RespuestaResolver["consultas"], ...(errores ? { errores } : {}) });
const preguntas = (n: number, tipo: PreguntaPedida["tipo"] = "unica"): PreguntaPedida[] => Array.from({ length: n }, (_, i) => ({ variable: `P${i}`, tipo }));
const leida = (v: string, base: string | null = null) => useDistribucionesStore.getState().leidas[claveDeDistribucion(base, v)];
const vaciar = () => new Promise((ok) => setTimeout(ok, 0));

afterEach(() => olvidarDistribuciones());

describe("pedido de distribuciones", () => {
  it("pide una sola vez cada pregunta, sin filtros y sin las numéricas", async () => {
    const pedidos: PedidoResolver[] = [];
    const resolver = vi.fn(async (p: PedidoResolver) => {
      pedidos.push(p);
      return respuesta(Object.fromEntries(Object.keys(p.consultas ?? {}).map((k) => [k, r])));
    });
    pedirDistribuciones(null, [{ variable: "sexo", tipo: "unica" }, { variable: "medios", tipo: "multiple" }, { variable: "edad", tipo: "numerica" }], resolver);
    expect(leida("sexo")).toEqual({ estado: "pedida" });
    expect(leida("edad")).toBeUndefined();
    await vaciar();
    expect(resolver).toHaveBeenCalledTimes(1);
    expect(Object.values(pedidos[0].consultas ?? {}).map((c) => [c.variables[0], c.medida, c.cortes])).toEqual([["sexo", "frecuencia", false], ["medios", "multiple", false]]);
    expect(pedidos[0].corte).toBeUndefined();
    expect(leida("sexo")).toEqual({ estado: "lista", resultado: r });
    pedirDistribuciones(null, [{ variable: "sexo", tipo: "unica" }], resolver);
    await vaciar();
    expect(resolver).toHaveBeenCalledTimes(1);
  });

  it("va en tandas, una tras otra", async () => {
    const tamanos: number[] = [];
    let enCurso = 0;
    let maximo = 0;
    const resolver = vi.fn(async (p: PedidoResolver) => {
      enCurso += 1;
      maximo = Math.max(maximo, enCurso);
      tamanos.push(Object.keys(p.consultas ?? {}).length);
      await vaciar();
      enCurso -= 1;
      return respuesta(Object.fromEntries(Object.keys(p.consultas ?? {}).map((k) => [k, r])));
    });
    pedirDistribuciones(null, preguntas(TANDA + 5), resolver);
    for (let i = 0; i < 6; i += 1) await vaciar();
    expect(tamanos).toEqual([TANDA, 5]);
    expect(maximo).toBe(1);
    expect(leida(`P${TANDA + 4}`)?.estado).toBe("lista");
  });

  it("la pregunta que el motor no pudo calcular queda sin distribución, y las demás llegan", async () => {
    const resolver = vi.fn(async () => respuesta({ q0: r, q1: null }, { q1: { codigo: "E_TABLERO_MEDIDA", mensaje: "no", status: 400, details: {} } }));
    pedirDistribuciones(null, preguntas(2), resolver);
    await vaciar();
    expect(leida("P0")?.estado).toBe("lista");
    expect(leida("P1")).toEqual({ estado: "sin" });
  });

  it("si el pedido falla entero, ninguna queda esperando para siempre", async () => {
    pedirDistribuciones(null, preguntas(2), vi.fn(async () => Promise.reject(new Error("sin red"))));
    await vaciar();
    expect(leida("P0")).toEqual({ estado: "sin" });
    expect(leida("P1")).toEqual({ estado: "sin" });
  });

  it("cada base tiene las suyas", async () => {
    const resolver = vi.fn(async (p: PedidoResolver) => respuesta(Object.fromEntries(Object.keys(p.consultas ?? {}).map((k) => [k, r]))));
    pedirDistribuciones("hogares", preguntas(1), resolver);
    await vaciar();
    expect(leida("P0", "hogares")?.estado).toBe("lista");
    expect(leida("P0")).toBeUndefined();
    expect(Object.values(resolver.mock.calls[0][0].consultas ?? {})[0].base_datos).toBe("hogares");
  });

  it("al olvidar, lo que llega de un pedido anterior no se guarda", async () => {
    let soltar: (x: RespuestaResolver) => void = () => undefined;
    const resolver = vi.fn(() => new Promise<RespuestaResolver>((ok) => { soltar = ok; }));
    pedirDistribuciones(null, preguntas(1), resolver);
    olvidarDistribuciones();
    soltar(respuesta({ q0: r }));
    await vaciar();
    expect(leida("P0")).toBeUndefined();
  });
});
