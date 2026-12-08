// H1 y H2 (0.11.3): "un solo jefe de hogar" se arma con bloques en la restricción de Parentesco, y la misma regla
// escrita a mano (ruta relativa, con o sin llaves) se abre como el bloque "como máximo N vueltas cumplen que".
import { describe, expect, it } from "vitest";
import type { Nodo } from "../tipos";
import { dentroDeVueltas, opcionesCampo } from "../ui/opciones";
import { aXlsform, escribirRestriccion } from "./escritura";
import { leer } from "./lectura";
import { leerRestriccion } from "./lector";
import { ctxR } from "./pruebas/contexto";

const ctx = ctxR("parentesco");

describe("H1: la pregunta de la restricción se elige dentro de las vueltas", () => {
  const regla: Nodo = { k: "maxVueltas", n: 1, c: { k: "esOpcion", p1: null, ops: [] } };
  it("dentro de 'como máximo N vueltas' el selector ofrece Parentesco", () => {
    expect(dentroDeVueltas({ regla }, ["regla", "c"])).toBe(true);
    const ofrecidas = opcionesCampo("p1", regla.c!, ctx, true).map((o) => o.valor);
    expect(ofrecidas[0]).toBe("parentesco");
  });
  it("fuera de las vueltas sigue sin ofrecerla (ahí es 'la respuesta')", () => {
    expect(dentroDeVueltas({ regla: regla.c }, ["regla"])).toBe(false);
    expect(opcionesCampo("p1", regla.c!, ctx, false).map((o) => o.valor)).not.toContain("parentesco");
  });
  it("con Parentesco elegido la regla se completa y se escribe sin llaves dentro del filtro", () => {
    const armada: Nodo = { ...regla, c: { k: "esOpcion", p1: "parentesco", ops: ["1"] } };
    const e = aXlsform(armada, ctx);
    expect(e).toEqual({ texto: "count(/data/miembros[(selected(parentesco, '1'))]) <= 1", completa: true });
    expect(leerRestriccion(e.texto, ctx)?.regla).toEqual(armada);
  });
  it("la frase concuerda con la cifra", () => {
    const armada: Nodo = { k: "maxVueltas", n: 1, c: { k: "esOpcion", p1: "parentesco", ops: ["1"] } };
    expect(leer(armada, ctx)).toBe('como máximo 1 vuelta cumple que "Parentesco con el jefe de hogar" es "Jefe o jefa"');
    expect(leer({ ...armada, n: 2 }, ctx)).toContain("como máximo 2 vueltas cumplen que");
  });
});

describe("H2: la regla escrita a mano se abre como bloque", () => {
  const esperada: Nodo = { k: "maxVueltas", n: 1, c: { k: "cmp", a: { k: "resp", propia: "parentesco" }, op: "=", b: { k: "txt", v: "1" } } };
  it.each([
    "count(../../miembros[parentesco = '1']) <= 1",
    "count(../../miembros[${parentesco} = '1']) <= 1",
  ])("%s", (texto) => {
    const r = leerRestriccion(texto, ctx);
    expect(r).toEqual({ regla: esperada, cuando: null });
    // Al editarla se escribe con la ruta que usan los bloques.
    expect(escribirRestriccion(r!, ctx).texto).toBe("count(/data/miembros[parentesco = '1']) <= 1");
  });
});
