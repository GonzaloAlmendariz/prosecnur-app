// =============================================================================
// piezas/modelo/lectura.ts — la regla en llano
// =============================================================================
// Port de `leer` del prototipo. Las preguntas se citan por su enunciado entre comillas (nunca por su nombre); una pieza
// compuesta dentro de otra va entre paréntesis para que se lea qué va dentro de qué; "1 decimal", "1 opción".
// Agregados sobre el prototipo: "la suma de" y "el promedio de" con un valor por fila (allí quedaban en blanco) y las
// opciones de "la respuesta incluye" por su rótulo.
// Lecturas del concepto (E13, 2026-12-03), sin cambiar la escritura:
// - una pregunta de opciones igual o distinta de un código de su lista se lee por el rótulo: "la respuesta no es No
//   sabe" (el rótulo sin comillas, como en "es De acuerdo o Muy de acuerdo" de la pieza de opciones);
// - igual o distinta de vacío: "la respuesta está vacía" o "no está vacía"; otra pregunta "tiene respuesta" o "no tiene
//   respuesta" (como la pieza "tiene respuesta"); un valor compuesto "está en blanco", que no depende del género;
// - "cuántos caracteres tiene X está entre 8 y 8" se lee "X tiene exactamente 8 caracteres", y entre dos cifras
//   distintas, "X tiene de 2 a 40 caracteres".
// =============================================================================

import type { ContextoArmador, Nodo, OpcionPregunta } from "../tipos";
import { AOPS, CLASES, FFECHA, HOJAS, OPS, PIEZAS } from "./catalogo";
import { citar, enLista, opcionesDeNodo, opcionesDePregunta, preguntaDe, repeticionDe } from "./contexto";

const HUECO = "…";

function rotulos(opciones: OpcionPregunta[], elegidas: string[]): string {
  // En el orden de la lista, como el prototipo; una opción que ya no está en la lista se nombra por su código, al final.
  const enOrden = opciones.filter((o) => elegidas.includes(o.nombre)).map((o) => o.rotulo);
  const perdidas = elegidas.filter((o) => !opciones.some((x) => x.nombre === o));
  return enLista([...enOrden, ...perdidas], "o") || HUECO;
}

export function leer(n: Nodo | null | undefined, ctx: ContextoArmador): string {
  if (!n) return HUECO;
  const sp = PIEZAS[n.k];
  const sub = (h: Nodo | null | undefined) => (h && !HOJAS.has(h.k) ? `(${leer(h, ctx)})` : leer(h, ctx));

  if (sp.eqv) {
    const ops = opcionesDeNodo(n, ctx);
    const ps = n.ps ?? [];
    const quien = n.k === "equivale"
      ? `lo que equivale ${citar(ctx, n.p1)}`
      : `${n.k === "promedio" ? "el promedio" : "la suma"} de ${ps.length} ${ps.length === 1 ? "pregunta" : "preguntas"}`;
    const resto = n.resto === "cero" ? "; las demás respuestas valen 0" : n.k === "equivale" ? "" : "; las demás respuestas no cuentan";
    const enlace = n.k === "equivale" ? ":" : n.k === "promedio" ? ", en el que" : ", en la que";
    return `${quien}${enlace} ${(n.eq ?? []).map((e) => `${rotulos(ops, e.ops)} equivale a ${e.v}`).join("; ")}${resto}`;
  }
  if (n.k === "cmp") {
    const igualdad = leerIgualdad(n, ctx, sub);
    if (igualdad) return igualdad;
  }
  if (n.k === "entre" && n.a?.k === "largo" && typeof n.lo?.v === "number" && typeof n.hi?.v === "number"
    && n.lo.k === "num" && n.hi.k === "num") {
    const de = sub(n.a.a);
    const [lo, hi] = [n.lo.v, n.hi.v];
    return lo === hi ? `${de} tiene exactamente ${lo} ${lo === 1 ? "carácter" : "caracteres"}` : `${de} tiene de ${lo} a ${hi} caracteres`;
  }
  if (sp.pila) {
    // Un grupo dentro de otro va entre paréntesis: "(A o B) y C".
    const items = (n.items ?? []).map((i) => (i && PIEZAS[i.k].pila ? `(${leer(i, ctx)})` : leer(i, ctx)));
    return items.join(n.k === "y" ? " y " : " o ");
  }
  if (sp.lista) {
    const items = (n.items ?? []).map(sub);
    return `${n.k === "sumaDe" ? "la suma de" : "el promedio de"} ${enLista(items)}`;
  }
  if (sp.casos) {
    const casos = (n.casos ?? []).map((c, i) => `${i ? "si no, si" : "Si"} ${leer(c.c, ctx)}, ${leer(c.v, ctx)}`);
    return `${casos.join("; ")}; en otro caso, ${leer(n.sino, ctx)}`;
  }

  return sp.plantilla
    .map((t) => {
      const k = t.slice(1);
      switch (t[0]) {
        case "$": return sub(campoNodo(n, k));
        case "?": return leer(campoNodo(n, k), ctx);
        case "#": return String(campoValor(n, k) ?? HUECO);
        case "&": {
          const v = String(campoValor(n, k) ?? "");
          return v === "" ? "vacío" : `"${v}"`;
        }
      }
      if (t === "@op") return OPS.find((o) => o[0] === n.op)?.[1] ?? HUECO;
      if (t === "@aop") return AOPS.find((o) => o[0] === n.aop)?.[1] ?? HUECO;
      if (t === "@fmt") return (n.partes ?? []).map((p) =>
        p.cl === "fijo" ? `"${p.t ?? ""}"`
          : p.cl === "correo" ? "un correo completo"
            : `${p.q === "min" ? "al menos " : ""}${p.q === "entre" ? `de ${p.n} a ${p.m ?? p.n}` : p.n} ${CLASES[p.cl].rotulo}`,
      ).join(", luego ");
      if (t === "@ps") return enLista((n.ps ?? []).map((p) => citar(ctx, p))) || HUECO;
      if (t === "@ops") return rotulos(opcionesDeNodo(n, ctx), n.ops ?? []);
      if (t === "@opcion") return n.opcion ? rotulos(opcionesDeNodo(n, ctx), [n.opcion]) : HUECO;
      if (t === "@opm") return n.opm ? rotulos(opcionesDePregunta(ctx, preguntaDe(ctx, n.pm)), [n.opm]) : HUECO;
      if (t === "%sola") return (n.ops?.length ?? 0) > 1 ? "no se marcan junto con otras" : "no se marca junto con otras";
      if (t === "%es") return preguntaDe(ctx, n.p1)?.tipo === "select_multiple" ? "incluye" : "es";
      if (t === "@rep") return n.rep ? ctx.repeticiones[n.rep] ?? n.rep : HUECO;
      if (t === "%rep") {
        const rep = repeticionDe(ctx, n.pr);
        return rep ? ctx.repeticiones[rep] ?? rep : "la repetición";
      }
      if (t === "@ff") return FFECHA.find((f) => f[0] === n.ff)?.[1] ?? HUECO;
      if (t[0] === "@") return citar(ctx, campoTexto(n, k));
      if (t === "decimales") return n.n === 1 ? "decimal" : "decimales";
      if (t === "opciones") return n.n === 1 ? "opción" : "opciones";
      if (t === "la que va en el lugar") return ", la que va en el lugar";
      return t;
    })
    .join(" ")
    .replace(/ ,/g, ",");
}

/** `X = ''`, `X != ''` y una pregunta de opciones igual o distinta de un código de su lista. null si no es el caso. */
function leerIgualdad(n: Nodo, ctx: ContextoArmador, sub: (h: Nodo | null | undefined) => string): string | null {
  if (n.op !== "=" && n.op !== "!=") return null;
  const literal = (h: Nodo | null | undefined) => h?.k === "txt" || h?.k === "num";
  const [sujeto, valor] = literal(n.b) && !literal(n.a) ? [n.a, n.b] : literal(n.a) && !literal(n.b) ? [n.b, n.a] : [null, null];
  if (!sujeto || !valor) return null;
  const igual = n.op === "=";
  if (valor.k === "txt" && String(valor.v ?? "") === "") {
    if (sujeto.k === "resp") return `la respuesta ${igual ? "está vacía" : "no está vacía"}`;
    if (sujeto.k === "preg") return `${citar(ctx, sujeto.id)} ${igual ? "no tiene respuesta" : "tiene respuesta"}`;
    return `${sub(sujeto)} ${igual ? "está en blanco" : "no está en blanco"}`;
  }
  const pregunta = sujeto.k === "resp" ? (ctx.modo === "restriccion" ? ctx.actual : null) : sujeto.k === "preg" ? preguntaDe(ctx, sujeto.id) : null;
  const opcion = opcionesDePregunta(ctx, pregunta).find((o) => o.nombre === String(valor.v ?? ""));
  if (!opcion) return null;
  return `${leer(sujeto, ctx)} ${igual ? "es" : "no es"} ${opcion.rotulo}`;
}

// Acceso por nombre de campo de la plantilla, sin perder el tipo.
function campoNodo(n: Nodo, k: string): Nodo | null | undefined {
  const v: unknown = n[k as keyof Nodo];
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Nodo) : null;
}
function campoValor(n: Nodo, k: string): string | number | undefined {
  const v: unknown = n[k as keyof Nodo];
  return typeof v === "string" || typeof v === "number" ? v : undefined;
}
function campoTexto(n: Nodo, k: string): string | null {
  const v: unknown = n[k as keyof Nodo];
  return typeof v === "string" ? v : null;
}
