// Operaciones del lienzo con el modelo real: no se arma una comparación de orden contra un texto (H1).
import { describe, expect, it } from "vitest";
import { modelo } from "../modelo";
import { ctxR } from "../modelo/pruebas/contexto";
import type { Nodo } from "../tipos";
import { AVISO_HORA, AVISO_ORDEN_TEXTO, AVISO_ORDEN_TEXTO_LARGO, NOTA_CIFRA_VACIADA, NOTA_CIFRAS_VACIADAS, avisoDeUnidades, colocarPieza } from "./operaciones";
import type { ContextoArmador } from "../tipos";
import { ctxC } from "../modelo/pruebas/contexto";

const texto = ctxR("afiliacion");
const resp: Nodo = { k: "resp" };
const num = (v: number): Nodo => ({ k: "num", v });

describe("colocarPieza y las comparaciones de orden contra un texto", () => {
  const base = { modo: "restriccion" as const, exigir: false, ctx: texto };

  it("soltar está entre en un texto deja cuántos caracteres tiene como sujeto y se coloca", () => {
    const r = colocarPieza(modelo, { ...base, raices: {}, sel: null, pieza: modelo.crear("entre", texto) });
    expect(r.ok).toBe(true);
    if (r.ok) expect(modelo.aXlsform(r.raices.regla ?? null, texto).texto).toBe("string-length(.) >= 1 and string-length(.) <= 10");
  });

  it("no deja poner la respuesta de un texto contra una cifra", () => {
    const raices = { regla: { k: "entre", a: null, lo: num(1), hi: num(10) } as Nodo };
    const r = colocarPieza(modelo, { ...base, raices, sel: ["regla", "a"], pieza: modelo.crear("resp", texto) });
    expect(r).toEqual({ ok: false, aviso: AVISO_ORDEN_TEXTO_LARGO });
    // Reemplazar cuántos caracteres tiene por la respuesta tampoco.
    const conLargo = { regla: modelo.crear("cmp", texto) };
    const r2 = colocarPieza(modelo, { ...base, raices: conLargo, sel: ["regla", "a"], pieza: resp });
    expect(r2).toEqual({ ok: false, aviso: AVISO_ORDEN_TEXTO_LARGO });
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
    // Cálculo: "es mayor que" nace con 0; la hora en el primer hueco deja el segundo vacío y elegido.
    const r = colocarPieza(modelo, { ...args, raices: { expr: modelo.crear("cmp", calc) }, sel: ["expr", "a"], pieza: modelo.crearPregunta("hora_fin") });
    expect(r).toEqual({
      ok: true, raices: { expr: { k: "cmp", a: { k: "preg", id: "hora_fin" }, op: ">", b: null } }, destino: ["expr", "a"], siguiente: ["expr", "b"],
      nota: NOTA_CIFRA_VACIADA,
    });
    // "Se exige solo cuando" de una restricción numérica: la respuesta reemplazada por una hora, igual.
    const n = ctxR("nota");
    const R: ContextoArmador = { ...n, preguntas: [...n.preguntas, ...hora.preguntas.filter((p) => p.tipo === "time")] };
    const r2 = colocarPieza(modelo, { modo: "restriccion", exigir: true, ctx: R, raices: { regla: null, cuando: modelo.crear("entre", R) }, sel: ["cuando", "a"], pieza: modelo.crearPregunta("hora_ini") });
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
