import { describe, expect, it, vi } from "vitest";

import type { PedidoResolver } from "../../../../api/dashboardTablero";
import type { RespuestaResolver, Resultado } from "../modelo/tipos";
import { AVISO_SIN_SEGUNDO_FILTRO, resolverConTope } from "./resolverConTope";

const resultado = (base: number): Resultado =>
  ({
    medida: "frecuencia", variables: ["v"], cruce: null, corte: [], ponderado: false, escala: "proporcion",
    orden_filas: "cuestionario", proporciones_suman_uno: true, base, avisos: [], celdas: [], partes: [],
  }) as unknown as Resultado;

const errorCorte = () => Object.assign(new Error("La cifra suma 3 variables entre filtros y segmento del cruce; el tope es 2."), { code: "E_TABLERO_CORTE" });
const resp = (r: Record<string, Resultado>): RespuestaResolver => ({ revision: 1, resultados: r, consultas: {} });

const dos = [{ variable: "sexo", codigo: "2" }, { variable: "edu", codigo: "3" }];

describe("pedido de resultados con el tope de dos preguntas", () => {
  it("sin error devuelve lo que da R", async () => {
    const r = await resolverConTope(async () => resp({ b1: resultado(10) }), { bloques: ["b1"] });
    expect(r.resultados.b1?.base).toBe(10);
    expect(r.errores).toEqual({});
  });

  it("E_TABLERO_CORTE de un bloque no rompe a los demás: ese va sin el segundo filtro y lo dice", async () => {
    const resolver = vi.fn(async (p: PedidoResolver) => {
      const ids = p.bloques ?? [];
      if (ids.length > 1) throw errorCorte();
      if (ids[0] === "cruce" && (p.corte?.length ?? 0) > 1) throw errorCorte();
      return resp({ [ids[0]]: resultado(p.corte?.length ?? 0) });
    });
    const r = await resolverConTope(resolver, { bloques: ["b1", "cruce"], corte: dos }, (v) => (v === "edu" ? "Nivel educativo" : v));
    expect(r.errores).toEqual({});
    expect(r.resultados.b1?.base).toBe(2);
    expect(r.resultados.cruce?.base).toBe(1);
    expect(r.resultados.b1?.avisos).toEqual([]);
    const aviso = r.resultados.cruce?.avisos[0];
    expect(aviso?.codigo).toBe(AVISO_SIN_SEGUNDO_FILTRO);
    expect(aviso?.mensaje).toContain("Nivel educativo");
  });

  it("otro error marca todos los bloques del pedido con su causa", async () => {
    const r = await resolverConTope(async () => { throw new Error("Sin base"); }, { bloques: ["a"], consultas: { c: {} as never } });
    expect(Object.keys(r.errores)).toEqual(["a", "c"]);
    expect((r.errores.a as Error).message).toBe("Sin base");
  });

  it("con un solo filtro no hay segundo que quitar: el bloque queda con su causa", async () => {
    const r = await resolverConTope(async () => { throw errorCorte(); }, { bloques: ["x"], corte: [dos[0]] });
    expect((r.errores.x as { code: string }).code).toBe("E_TABLERO_CORTE");
  });
});
