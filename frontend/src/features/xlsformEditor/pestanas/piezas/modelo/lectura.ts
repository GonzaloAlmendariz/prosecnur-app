// =============================================================================
// piezas/modelo/lectura.ts — la regla en llano
// =============================================================================
// Port de `leer` del prototipo. Las preguntas se citan por su enunciado entre comillas (nunca por su nombre); una pieza
// compuesta dentro de otra va entre paréntesis para que se lea qué va dentro de qué; "1 decimal", "1 opción".
// Agregados sobre el prototipo: "la suma de" y "el promedio de" con un valor por fila (allí quedaban en blanco) y las
// opciones de "la respuesta incluye" por su rótulo.
// Lecturas del concepto (E13, 2026-12-03), sin cambiar la escritura:
// - una pregunta de opciones igual o distinta de un código de su lista se lee por el rótulo: "la respuesta no es "No
//   sabe"";
// - igual o distinta de vacío: "la respuesta está vacía" o "no está vacía"; otra pregunta "tiene respuesta" o "no tiene
//   respuesta" (como la pieza "tiene respuesta"); un valor compuesto "está en blanco", que no depende del género;
// - "cuántos caracteres tiene X está entre 8 y 8" se lee "X tiene exactamente 8 caracteres", y entre dos cifras
//   distintas, "X tiene de 2 a 40 caracteres".
// Oleada 2 de la lectura (2026-12-03), solo lectura:
// - todo rótulo de opción va entre comillas, como los enunciados, para que no se mezcle con la frase ("no es "No sabe"
//   y tiene respuesta"); enunciados y rótulos se citan en una línea y, si son largos, recortados (`enUnaLinea`);
// - un cálculo sin enunciado propio se cita "el cálculo "total_espacios"" (`citar`), varios "los cálculos "a" y "b"";
// - una pila cuyas partes hablan de lo mismo lo nombra una vez: ""Sala de espera" no es "No utilicé" y tiene respuesta";
// - "no se cumple que (…)" con un grupo; "e" ante i y "u" ante o; "del cálculo", "al cálculo";
// - equivalencias como puntaje ("el puntaje de X, donde "Sí" vale 1"); un texto de espacios se lee "un espacio";
//   "sin separador"; "tiene la forma de un correo completo"; "la del mismo lugar que esta vuelta"; una búsqueda en una
//   tabla por su propia columna se lee "aparece en la columna"; "que se calcula una sola vez" (sin género).
// =============================================================================

import type { ContextoArmador, Nodo, OpcionPregunta, ParteFormato } from "../tipos";
import { AOPS, CLASES, FFECHA, HOJAS, OPS, PIEZAS } from "./catalogo";
import { citar, citarRotulo, citarVarias, conjuncion, enLista, opcionesDeNodo, opcionesDePregunta, preguntaDe, repeticionDe } from "./contexto";

const HUECO = "…";

function rotulos(opciones: OpcionPregunta[], elegidas: string[]): string {
  // En el orden de la lista, como el prototipo; una opción que ya no está en la lista se nombra por su código, al final.
  const enOrden = opciones.filter((o) => elegidas.includes(o.nombre)).map((o) => o.rotulo);
  const perdidas = elegidas.filter((o) => !opciones.some((x) => x.nombre === o));
  return enLista([...enOrden, ...perdidas].map(citarRotulo), "o") || HUECO;
}

/** Un texto fijo: entre comillas; vacío o solo espacios, con su nombre. */
function textoFijo(v: string): string {
  if (v === "") return "vacío";
  if (/^ +$/.test(v)) return v.length === 1 ? "un espacio" : `${v.length} espacios`;
  return `"${v}"`;
}

// Singular de las clases de "tiene la forma" para "1 dígito", "1 letra mayúscula".
const CLASE_SINGULAR: Partial<Record<ParteFormato["cl"], string>> = {
  dig: "dígito", dig19: "dígito del 1 al 9", mayus: "letra mayúscula", minus: "letra minúscula", letra: "letra",
  espacio: "letra o espacio",
};

function parteFormato(p: ParteFormato): string {
  if (p.cl === "fijo") return `"${p.t ?? ""}"`;
  if (p.cl === "correo") return "un correo completo";
  const rotulo = p.q !== "entre" && p.n === 1 ? CLASE_SINGULAR[p.cl] ?? CLASES[p.cl].rotulo : CLASES[p.cl].rotulo;
  return `${p.q === "min" ? "al menos " : ""}${p.q === "entre" ? `de ${p.n} a ${p.m ?? p.n}` : p.n} ${rotulo}`;
}

/**
 * Opciones que no se marcan junto con otras, una pieza por opción y seguidas en "se cumplen todas", se leen como una
 * sola: ""No sabe" o "No opina" no se marcan junto con otras" dice lo mismo que dos frases.
 */
function juntarSolas(items: (Nodo | null)[]): (Nodo | null)[] {
  return items.reduce<(Nodo | null)[]>((acc, i) => {
    const antes = acc[acc.length - 1];
    if (i?.k === "sola" && antes?.k === "sola") acc[acc.length - 1] = { ...antes, ops: [...(antes.ops ?? []), ...(i.ops ?? [])] };
    else acc.push(i);
    return acc;
  }, []);
}

/** "no se marca junto con otras" con una opción, "no se marcan" con varias. */
const verboSola = (n: Nodo) => ((n.ops?.length ?? 0) > 1 ? "no se marcan junto con otras" : "no se marca junto con otras");

/** "se marca exactamente 1 opción", "se marcan como máximo 3 opciones": el verbo concuerda con la cantidad. */
/** "1 vuelta cumple que", "2 vueltas cumplen que": concuerda con la cifra de la pieza. */
export const vueltasCumplen = (n: Nodo): string => (n.n === 1 ? "vuelta cumple que" : "vueltas cumplen que");

const verboMarca = (n: Nodo) => (n.n === 1 ? "se marca" : "se marcan");

/** Une con "y" u "o" y la conjunción que pide la palabra siguiente ("e incluye"). */
function juntar(xs: string[], con: "y" | "o"): string {
  return xs.reduce((acc, x, i) => (i ? `${acc} ${conjuncion(con, x)} ${x}` : x), "");
}

// "de el cálculo" es "del cálculo"; "a el cálculo", "al cálculo".
const contraer = (t: string) => t.replace(/(^|[\s(])(de|a) el cálculo "/g, (_t, antes: string, p: string) => `${antes}${p === "de" ? "del" : "al"} cálculo "`);

export function leer(n: Nodo | null | undefined, ctx: ContextoArmador): string {
  return contraer(leerNodo(n, ctx));
}

type Sub = (h: Nodo | null | undefined) => string;

function leerNodo(n: Nodo | null | undefined, ctx: ContextoArmador): string {
  if (!n) return HUECO;
  const sp = PIEZAS[n.k];
  const sub: Sub = (h) => (h && !HOJAS.has(h.k) ? `(${leerNodo(h, ctx)})` : leerNodo(h, ctx));

  if (sp.eqv) {
    const ops = opcionesDeNodo(n, ctx);
    const ps = n.ps ?? [];
    const quien = n.k === "equivale"
      ? `el puntaje de ${citar(ctx, n.p1)}`
      : `${n.k === "promedio" ? "el promedio" : "la suma"} de ${ps.length} ${ps.length === 1 ? "pregunta" : "preguntas"}`;
    const resto = n.resto === "cero" ? "; las demás respuestas valen 0" : n.k === "equivale" ? "" : "; las demás respuestas no cuentan";
    const eq = (n.eq ?? []).map((e) => `${rotulos(ops, e.ops)} vale ${e.v}`).join("; ");
    return `${quien}, donde ${eq || HUECO}${resto}`;
  }
  const partes = partir(n, ctx, sub);
  if (partes) return `${partes.sujeto} ${partes.predicado}`;
  if (sp.pila) {
    const items = n.k === "y" ? juntarSolas(n.items ?? []) : n.items ?? [];
    const con = n.k === "y" ? "y" : "o";
    // Partes que hablan de lo mismo lo nombran una vez: "X no es "No sabe" y tiene respuesta".
    const porPartes = items.map((i) => (i ? partir(i, ctx, sub) : null));
    // Se compara la identidad del sujeto (la respuesta o el nombre de la pregunta), nunca el texto citado: dos
    // preguntas con el mismo enunciado son dos sujetos, y un hueco no es el mismo sujeto que otro.
    const primera = porPartes[0];
    if (items.length > 1 && primera?.clave && porPartes.every((p) => p?.clave === primera.clave)) {
      return `${primera.sujeto} ${enLista(porPartes.map((p) => p?.predicado ?? HUECO), con)}`;
    }
    // Un grupo dentro de otro va entre paréntesis: "(A o B) y C".
    return juntar(items.map((i) => (i && PIEZAS[i.k].pila ? `(${leerNodo(i, ctx)})` : leerNodo(i, ctx))), con);
  }
  if (sp.lista) {
    const items = n.items ?? [];
    const preguntas = items.every((i) => i?.k === "preg" && i.id) ? items.map((i) => i?.id ?? "") : null;
    const pie = sp.frase?.pie ? `, ${sp.frase.pie} ${sub(n.a ?? null)}` : "";
    return `${sp.frase?.cabecera ?? sp.nombre} ${preguntas ? citarVarias(ctx, preguntas) : enLista(items.map(sub), sp.frase?.pie ? sp.frase.con : undefined)}${pie}`;
  }
  if (sp.casos) {
    // Un caso sobre el mismo sujeto que el anterior (por identidad) no lo repite: "si no, si es menor o igual que 44".
    let previo: string | null = null;
    const casos = (n.casos ?? []).map((c, i) => {
      const partes = c.c ? partir(c.c, ctx, sub) : null;
      const condicion = partes?.clave && partes.clave === previo ? partes.predicado : leerNodo(c.c, ctx);
      previo = partes?.clave ?? null;
      return `${i ? "si no, si" : "Si"} ${condicion}, ${leerNodo(c.v, ctx)}`;
    });
    return `${casos.join("; ")}; en otro caso, ${leerNodo(n.sino, ctx)}`;
  }
  switch (n.k) {
    case "no":
      return `no se cumple que ${n.x && PIEZAS[n.x.k].pila ? `(${leerNodo(n.x, ctx)})` : leerNodo(n.x, ctx)}`;
    case "unaVez":
      return `${sub(n.a)}, que se calcula una sola vez`;
    case "juntarV":
      if (n.sep === "") return `las respuestas de ${citar(ctx, n.pr)} en todas las vueltas, sin separador`;
      break;
    case "opcionN":
      if (n.lugar?.k === "vuelta") return `de las opciones marcadas en ${citar(ctx, n.pm)}, la del mismo lugar que esta vuelta`;
      break;
    case "enVuelta":
      if (n.lugar?.k === "vuelta") return `${citar(ctx, n.pr)} en la vuelta con el mismo número que esta`;
      if (n.lugar?.k === "preg") return `${citar(ctx, n.pr)} en la vuelta que indica ${citar(ctx, n.lugar.id)}`;
      break;
  }

  return sp.plantilla
    .map((t) => {
      const k = t.slice(1);
      switch (t[0]) {
        case "$": return sub(campoNodo(n, k));
        case "?": return leerNodo(campoNodo(n, k), ctx);
        case "#": return String(campoValor(n, k) ?? HUECO);
        case "&": return textoFijo(String(campoValor(n, k) ?? ""));
      }
      if (t === "@op") return OPS.find((o) => o[0] === n.op)?.[1] ?? HUECO;
      if (t === "@aop") return AOPS.find((o) => o[0] === n.aop)?.[1] ?? HUECO;
      if (t === "@ps") return n.ps?.length ? citarVarias(ctx, n.ps) : HUECO;
      if (t === "@ops") return rotulos(opcionesDeNodo(n, ctx), n.ops ?? []);
      if (t === "@opcion") return n.opcion ? rotulos(opcionesDeNodo(n, ctx), [n.opcion]) : HUECO;
      if (t === "@opm") return n.opm ? rotulos(opcionesDePregunta(ctx, preguntaDe(ctx, n.pm)), [n.opm]) : HUECO;
      if (t === "%sola") return verboSola(n);
      if (t === "%marca") return verboMarca(n);
      if (t === "%vueltas") return vueltasCumplen(n);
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

/**
 * Una condición partida en sujeto y predicado ("la respuesta" + "está entre 0 y 10"), para que una pila que habla
 * siempre de lo mismo lo nombre una vez. null si la pieza no se lee así.
 */
type Partes = { sujeto: string; predicado: string; clave: string | null };

/** Identidad del sujeto: la respuesta o una pregunta por su nombre. Un hueco o un valor compuesto no tienen. */
function claveDe(h: Nodo | null | undefined): string | null {
  if (h?.k === "resp") return "resp";
  if (h?.k === "preg" && h.id) return `preg:${h.id}`;
  return null;
}

function partir(n: Nodo, ctx: ContextoArmador, sub: Sub): Partes | null {
  switch (n.k) {
    case "cmp": {
      const igualdad = leerIgualdad(n, ctx, sub);
      if (igualdad) return igualdad;
      return { sujeto: sub(n.a), predicado: `${OPS.find((o) => o[0] === n.op)?.[1] ?? HUECO} ${sub(n.b)}`, clave: claveDe(n.a) };
    }
    case "entre": {
      if (n.a?.k === "largo" && n.lo?.k === "num" && n.hi?.k === "num" && typeof n.lo.v === "number" && typeof n.hi.v === "number") {
        const [lo, hi] = [n.lo.v, n.hi.v];
        return {
          sujeto: sub(n.a.a),
          clave: claveDe(n.a.a),
          predicado: lo === hi ? `tiene exactamente ${lo} ${lo === 1 ? "carácter" : "caracteres"}` : `tiene de ${lo} a ${hi} caracteres`,
        };
      }
      return { sujeto: sub(n.a), predicado: `está entre ${sub(n.lo)} y ${sub(n.hi)}`, clave: claveDe(n.a) };
    }
    case "llena":
      return { sujeto: sub(n.a), predicado: n.a?.k === "resp" ? "no está vacía" : "tiene respuesta", clave: claveDe(n.a) };
    case "esOpcion":
      return {
        sujeto: citar(ctx, n.p1),
        clave: n.p1 ? `preg:${n.p1}` : null,
        predicado: `${preguntaDe(ctx, n.p1)?.tipo === "select_multiple" ? "incluye" : "es"} ${rotulos(opcionesDeNodo(n, ctx), n.ops ?? [])}`,
      };
    case "incluye":
      return { sujeto: "la respuesta", clave: "resp", predicado: `incluye ${n.opcion ? rotulos(opcionesDeNodo(n, ctx), [n.opcion]) : HUECO}` };
    case "esEntero":
      return { sujeto: sub(n.a), predicado: "es un número entero", clave: claveDe(n.a) };
    case "decimales":
      return { sujeto: sub(n.a), clave: claveDe(n.a), predicado: `tiene como máximo ${n.n ?? HUECO} ${n.n === 1 ? "decimal" : "decimales"}` };
    case "formato": {
      const ps = n.partes ?? [];
      const forma = ps.length === 1 && ps[0]?.cl === "correo"
        ? "tiene la forma de un correo completo"
        : `tiene la forma: ${ps.map(parteFormato).join(", luego ") || HUECO}`;
      return { sujeto: sub(n.a), predicado: forma, clave: claveDe(n.a) };
    }
    // Las piezas de cantidad de opciones nombran de qué respuesta son con "en la respuesta". Su clave no es "resp":
    // "la respuesta incluye X y se marcan como máximo 3" no concuerda; entre ellas sí se nombra una vez.
    case "sola":
      return { sujeto: "en la respuesta,", clave: "enResp", predicado: `${rotulos(opcionesDeNodo(n, ctx), n.ops ?? [])} ${verboSola(n)}` };
    case "exacto":
    case "max":
    case "min": {
      const cuanto = n.k === "exacto" ? "exactamente" : n.k === "max" ? "como máximo" : "al menos";
      return { sujeto: "en la respuesta", clave: "enResp", predicado: `${verboMarca(n)} ${cuanto} ${n.n ?? HUECO} ${n.n === 1 ? "opción" : "opciones"}` };
    }
    case "distinta":
      return { sujeto: "la respuesta", clave: "resp", predicado: `es distinta de ${n.ps?.length ? citarVarias(ctx, n.ps) : HUECO}` };
    case "sumaIgual":
      return { sujeto: "la respuesta", clave: "resp", predicado: `es igual a la suma de ${n.ps?.length ? citarVarias(ctx, n.ps) : HUECO}` };
    default:
      return null;
  }
}

/**
 * `X = ''`, `X != ''`, una pregunta de opciones igual o distinta de un código de su lista y una búsqueda en una tabla
 * por su propia columna. null si no es el caso.
 */
function leerIgualdad(n: Nodo, ctx: ContextoArmador, sub: Sub): Partes | null {
  if (n.op !== "=" && n.op !== "!=") return null;
  const literal = (h: Nodo | null | undefined) => h?.k === "txt" || h?.k === "num";
  const [sujeto, valor] = literal(n.b) && !literal(n.a) ? [n.a, n.b] : literal(n.a) && !literal(n.b) ? [n.b, n.a] : [null, null];
  if (!sujeto || !valor) return null;
  const igual = n.op === "=";
  if (valor.k === "txt" && String(valor.v ?? "") === "") {
    if (sujeto.k === "resp") return { sujeto: "la respuesta", predicado: igual ? "está vacía" : "no está vacía", clave: "resp" };
    if (sujeto.k === "preg") {
      return { sujeto: citar(ctx, sujeto.id), predicado: igual ? "no tiene respuesta" : "tiene respuesta", clave: claveDe(sujeto) };
    }
    if (sujeto.k === "tabla" && sujeto.col && sujeto.col === sujeto.clave) {
      // La columna que se devuelve es la misma por la que se busca: la regla pregunta si el valor está en la tabla.
      return {
        sujeto: sub(sujeto.a),
        clave: claveDe(sujeto.a),
        predicado: `${igual ? "no aparece" : "aparece"} en la columna ${textoFijo(sujeto.col)} de la tabla ${textoFijo(sujeto.tabla ?? "")}`,
      };
    }
    return { sujeto: sub(sujeto), predicado: igual ? "está en blanco" : "no está en blanco", clave: null };
  }
  const pregunta = sujeto.k === "resp" ? (ctx.modo === "restriccion" ? ctx.actual : null) : sujeto.k === "preg" ? preguntaDe(ctx, sujeto.id) : null;
  const opcion = opcionesDePregunta(ctx, pregunta).find((o) => o.nombre === String(valor.v ?? ""));
  if (!opcion) return null;
  return { sujeto: leerNodo(sujeto, ctx), predicado: `${igual ? "es" : "no es"} ${citarRotulo(opcion.rotulo)}`, clave: claveDe(sujeto) };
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
