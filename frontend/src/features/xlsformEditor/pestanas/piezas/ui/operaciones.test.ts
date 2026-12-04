// Operaciones del lienzo con el modelo real: no se arma una comparación de orden contra un texto (H1).
import { describe, expect, it } from "vitest";
import { modelo } from "../modelo";
import { ctxR } from "../modelo/pruebas/contexto";
import type { Nodo } from "../tipos";
import {
  AVISO_HORA, AVISO_ORDEN_TEXTO, AVISO_ORDEN_TEXTO_LARGO, NOTA_CIFRA_VACIADA, NOTA_CIFRAS_VACIADAS, avisoDeUnidades, colocarPieza,
  eleccionesPendientes, faltantes, selectorDeEleccion,
} from "./operaciones";
import type { ContextoArmador } from "../tipos";
import { ctxC } from "../modelo/pruebas/contexto";

const texto = ctxR("afiliacion");
const resp: Nodo = { k: "resp" };
const num = (v: number): Nodo => ({ k: "num", v });

describe("colocarPieza y las comparaciones de orden contra un texto", () => {
  const base = { modo: "restriccion" as const, exigir: false, ctx: texto };

  it("está entre en un texto nace vacío; la respuesta arrastrada a su sujeto avisa de cuántos caracteres tiene", () => {
    const r = colocarPieza(modelo, { ...base, raices: {}, sel: null, pieza: modelo.crear("entre", texto) });
    expect(r.ok && r.raices.regla).toEqual({ k: "entre", a: null, lo: null, hi: null });
    if (!r.ok) return;
    // "Está entre" siempre ordena: la respuesta de un texto se rechaza aunque los extremos sigan vacíos.
    expect(colocarPieza(modelo, { ...base, raices: r.raices, sel: ["regla", "a"], pieza: modelo.crear("resp", texto) }))
      .toEqual({ ok: false, aviso: AVISO_ORDEN_TEXTO_LARGO });
    // Con "cuántos caracteres tiene" la respuesta como sujeto, las cifras entran.
    let raices = { regla: { k: "entre", a: { k: "largo", a: resp }, lo: null, hi: null } as Nodo };
    for (const [lado, v] of [["lo", 2], ["hi", 40]] as const) {
      const p = colocarPieza(modelo, { ...base, raices, sel: ["regla", lado], pieza: num(v) });
      expect(p.ok, lado).toBe(true);
      if (p.ok) raices = { regla: p.raices.regla ?? null } as typeof raices;
    }
    expect(modelo.aXlsform(raices.regla, texto).texto).toBe("string-length(.) >= 2 and string-length(.) <= 40");
  });

  it("no deja poner la respuesta de un texto contra una cifra", () => {
    const raices = { regla: { k: "entre", a: null, lo: num(1), hi: num(10) } as Nodo };
    const r = colocarPieza(modelo, { ...base, raices, sel: ["regla", "a"], pieza: modelo.crear("resp", texto) });
    expect(r).toEqual({ ok: false, aviso: AVISO_ORDEN_TEXTO_LARGO });
    // Reemplazar cuántos caracteres tiene por la respuesta tampoco.
    const conLargo = { regla: { k: "cmp", a: { k: "largo", a: resp }, op: ">", b: num(0) } as Nodo };
    const r2 = colocarPieza(modelo, { ...base, raices: conLargo, sel: ["regla", "a"], pieza: resp });
    expect(r2).toEqual({ ok: false, aviso: AVISO_ORDEN_TEXTO_LARGO });
  });

  it("la respuesta de un texto arrastrada al sujeto vacío de es mayor que recibe el aviso de cuántos caracteres tiene", () => {
    const vacia = modelo.crear("cmp", texto);
    expect(vacia).toEqual({ k: "cmp", a: null, op: undefined, b: null });
    // El analista elige "es mayor que" y luego arrastra la respuesta.
    const conOp = { regla: { ...vacia, op: ">" } as Nodo };
    expect(colocarPieza(modelo, { ...base, raices: conOp, sel: ["regla", "a"], pieza: modelo.crear("resp", texto) }))
      .toEqual({ ok: false, aviso: AVISO_ORDEN_TEXTO_LARGO });
    // Con el operador sin elegir, la respuesta entra; elegir después "es mayor que" da el mismo aviso.
    const r = colocarPieza(modelo, { ...base, raices: { regla: vacia }, sel: ["regla", "a"], pieza: modelo.crear("resp", texto) });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(avisoDeUnidades(r.raices, { regla: { ...r.raices.regla!, op: ">" } }, texto)).toBe(AVISO_ORDEN_TEXTO_LARGO);
    // Por igual sí se compara.
    expect(avisoDeUnidades(r.raices, { regla: { ...r.raices.regla!, op: "=" } }, texto)).toBeNull();
  });

  it("no deja poner un texto fijo en un extremo de está entre", () => {
    const raices = { regla: { k: "entre", a: { k: "largo", a: resp }, lo: null, hi: num(10) } as Nodo };
    const r = colocarPieza(modelo, { ...base, raices, sel: ["regla", "lo"], pieza: modelo.crear("txt", texto) });
    expect(r).toEqual({ ok: false, aviso: AVISO_ORDEN_TEXTO_LARGO });
    // Una cifra sí.
    expect(colocarPieza(modelo, { ...base, raices, sel: ["regla", "lo"], pieza: num(2) }).ok).toBe(true);
  });

  it("la igualdad con un texto fijo sí se arma", () => {
    const raices = { regla: { k: "cmp", a: resp, op: "=", b: null } as Nodo };
    expect(colocarPieza(modelo, { ...base, raices, sel: ["regla", "b"], pieza: modelo.crear("txt", texto) }).ok).toBe(true);
  });

  it("una regla abierta que ya traía la comparación se puede seguir editando", () => {
    // `. >= 1 and . <= 10` en un texto (escrita a mano): sumar un requisito no la bloquea.
    const raices = { regla: { k: "entre", a: resp, lo: num(1), hi: num(10) } as Nodo };
    const r = colocarPieza(modelo, { ...base, raices, sel: null, pieza: modelo.crear("llena", texto) });
    expect(r.ok).toBe(true);
  });
});

describe("avisoDeUnidades", () => {
  const conHora = (ctx: ContextoArmador, extra = true): ContextoArmador => ({
    ...ctx,
    actual: { nombre: "hora_fin", enunciado: "Hora de fin", tipo: "time", repeticion: null },
    preguntas: [...ctx.preguntas, ...(extra ? [{ nombre: "hora_ini", enunciado: "Hora de inicio", tipo: "time", repeticion: null }] : [])],
  });
  const hora = conHora(ctxR("nota"));

  it("una hora se ordena con otra hora o con la respuesta, nunca con un número ni un texto (6 y 7)", () => {
    const base = { regla: { k: "cmp", a: resp, op: ">", b: null } as Nodo };
    const con = (b: Nodo, op: Nodo["op"] = ">") => ({ regla: { k: "cmp", a: resp, op, b } as Nodo });
    expect(avisoDeUnidades(base, con({ k: "preg", id: "hora_ini" }), hora)).toBeNull();
    expect(avisoDeUnidades(base, con(num(8)), hora)).toBe(AVISO_HORA);
    expect(avisoDeUnidades(base, con({ k: "txt", v: "08:00" }), hora)).toBe(AVISO_ORDEN_TEXTO);
    expect(avisoDeUnidades(base, con({ k: "preg", id: "nota" }), { ...hora, preguntas: [...hora.preguntas, ctxR("nota").actual] })).toBe(AVISO_HORA);
    // La igualdad no se revisa: vacía o contra una cifra (hallazgo 2).
    expect(avisoDeUnidades(base, con({ k: "txt", v: "" }, "="), hora)).toBeNull();
    expect(avisoDeUnidades(base, con({ k: "txt", v: "" }, "!="), hora)).toBeNull();
    expect(avisoDeUnidades(base, con(num(8), "="), hora)).toBeNull();
    const r = colocarPieza(modelo, { raices: base, sel: ["regla", "b"], pieza: num(8), modo: "restriccion", exigir: false, ctx: hora });
    expect(r).toEqual({ ok: false, aviso: AVISO_HORA });
    expect(colocarPieza(modelo, { raices: base, sel: ["regla", "b"], pieza: modelo.crearPregunta("hora_ini"), modo: "restriccion", exigir: false, ctx: hora }).ok).toBe(true);
  });

  it("una hora puesta frente a una cifra vacía la cifra y la deja como hueco elegido (hallazgo 1)", () => {
    const calc: ContextoArmador = { ...ctxC(), preguntas: [...ctxC().preguntas, ...hora.preguntas.filter((p) => p.tipo === "time"), hora.actual] };
    const args = { modo: "calculo" as const, exigir: false, ctx: calc };
    // Cálculo: "es mayor que" con un 0 que puso el analista; la hora en el primer hueco deja el segundo vacío y elegido.
    const conCero: Nodo = { ...modelo.crear("cmp", calc), op: ">", b: num(0) };
    const r = colocarPieza(modelo, { ...args, raices: { expr: conCero }, sel: ["expr", "a"], pieza: modelo.crearPregunta("hora_fin") });
    expect(r).toEqual({
      ok: true, raices: { expr: { k: "cmp", a: { k: "preg", id: "hora_fin" }, op: ">", b: null } }, destino: ["expr", "a"], siguiente: ["expr", "b"],
      nota: NOTA_CIFRA_VACIADA,
    });
    // "Se exige solo cuando" de una restricción numérica: la respuesta reemplazada por una hora, igual.
    const n = ctxR("nota");
    const R: ContextoArmador = { ...n, preguntas: [...n.preguntas, ...hora.preguntas.filter((p) => p.tipo === "time")] };
    const entre: Nodo = { ...modelo.crear("entre", R), a: resp, lo: num(1), hi: num(10) };
    const r2 = colocarPieza(modelo, { modo: "restriccion", exigir: true, ctx: R, raices: { regla: null, cuando: entre }, sel: ["cuando", "a"], pieza: modelo.crearPregunta("hora_ini") });
    expect(r2.ok && r2.raices.cuando).toEqual({ k: "entre", a: { k: "preg", id: "hora_ini" }, lo: null, hi: null });
    // Los dos extremos de "está entre": la nota concuerda en plural.
    expect(r2.ok && r2.nota).toBe(NOTA_CIFRAS_VACIADAS);
    // Una cifra en el mismo lado que se quiere poner sigue rechazada: no hay nada que vaciar.
    const r3 = colocarPieza(modelo, { ...args, raices: { expr: { k: "cmp", a: modelo.crearPregunta("hora_fin"), op: ">", b: null } }, sel: ["expr", "b"], pieza: num(3) });
    expect(r3).toEqual({ ok: false, aviso: AVISO_HORA });
  });

  it("la igualdad de una hora contra vacío no falla en un cálculo ni en el cuando (hallazgo 2)", () => {
    const calc: ContextoArmador = { ...ctxC(), preguntas: [...ctxC().preguntas, ...hora.preguntas.filter((p) => p.tipo === "time")] };
    const vacia = (op: Nodo["op"]): Nodo => ({ k: "cmp", a: { k: "preg", id: "hora_ini" }, op, b: { k: "txt", v: "" } });
    expect(avisoDeUnidades({ expr: null }, { expr: vacia("=") }, calc)).toBeNull();
    expect(avisoDeUnidades({ expr: null }, { expr: { k: "si", casos: [{ c: vacia("="), v: num(0) }], sino: num(1) } }, calc)).toBeNull();
    const n = ctxR("nota");
    const R: ContextoArmador = { ...n, preguntas: [...n.preguntas, ...hora.preguntas.filter((p) => p.tipo === "time")] };
    expect(avisoDeUnidades({ regla: null, cuando: null }, { regla: null, cuando: vacia("!=") }, R)).toBeNull();
  });

  it("frente a un texto fijo en un cálculo no sugiere cuántos caracteres tiene (9)", () => {
    const base = { expr: { k: "cmp", a: { k: "preg", id: "nota" }, op: ">", b: null } as Nodo };
    const despues = { expr: { k: "cmp", a: { k: "preg", id: "nota" }, op: ">", b: { k: "txt", v: "a" } } as Nodo };
    expect(avisoDeUnidades(base, despues, ctxC())).toBe(AVISO_ORDEN_TEXTO);
    // En la restricción de una pregunta de texto sí, porque se mide la respuesta.
    const rt = { regla: { k: "cmp", a: resp, op: "=", b: num(3) } as Nodo };
    expect(avisoDeUnidades(rt, { regla: { ...rt.regla!, op: ">" } }, texto)).toBe(AVISO_ORDEN_TEXTO_LARGO);
  });
});

describe("lo que falta por completar cuenta las cifras sin escribir y el operador sin elegir", () => {
  const n = ctxR("nota");

  it("una comparación recién puesta: dos huecos y el operador", () => {
    const raices = { regla: modelo.crear("cmp", n) };
    expect(faltantes(modelo, raices, "restriccion", false)).toBe(3);
    expect(eleccionesPendientes(modelo, raices, "restriccion")).toEqual([["regla", "op"]]);
  });

  it("un número sin cifra cuenta como por completar hasta que se escribe", () => {
    const sinCifra = { regla: { k: "cmp", a: resp, op: ">", b: modelo.crear("num", n) } as Nodo };
    expect(faltantes(modelo, sinCifra, "restriccion", false)).toBe(1);
    expect(eleccionesPendientes(modelo, sinCifra, "restriccion")).toEqual([["regla", "b", "v"]]);
    expect(modelo.aXlsform(sinCifra.regla, n).completa).toBe(false);
    const escrita = { regla: { ...sinCifra.regla, b: num(0) } as Nodo };
    expect(faltantes(modelo, escrita, "restriccion", false)).toBe(0);
    expect(modelo.aXlsform(escrita.regla, n)).toEqual({ texto: ". > 0", completa: true });
  });

  it("las cantidades de opciones, los decimales y el redondeo sin cifra también cuentan", () => {
    const m = ctxR("servicios");
    for (const k of ["exacto", "max", "min"] as const) {
      expect(eleccionesPendientes(modelo, { regla: modelo.crear(k, m) }, "restriccion"), k).toEqual([["regla", "n"]]);
    }
    const p = ctxR("pago_agua");
    expect(eleccionesPendientes(modelo, { regla: { ...modelo.crear("decimales", p), a: resp } }, "restriccion")).toEqual([["regla", "n"]]);
    expect(eleccionesPendientes(modelo, { expr: { ...modelo.crear("redondear", ctxC()), a: num(1) } }, "calculo")).toEqual([["expr", "n"]]);
    expect(eleccionesPendientes(modelo, { expr: { k: "redondear", a: num(1), n: 0 } }, "calculo")).toEqual([]);
  });

  it("ir al primero encuentra el campo de la cifra", () => {
    expect(selectorDeEleccion(["regla", "b", "v"])).toContain('[data-cifra="regla.b.v"]');
  });
});
