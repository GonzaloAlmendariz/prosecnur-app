// =============================================================================
// piezas/modelo/lector.ts — de una expresión XLSForm existente al árbol de piezas
// =============================================================================
// Nuevo respecto del prototipo (que solo creaba). Parsea con el lector de la app (`parseExpressionStrict`) y reconoce
// las formas que escribe `aXlsform`. Si algo no es de piezas devuelve null, nunca un árbol a medias: la pestaña
// ofrece entonces el editor de texto.
//
// El AST de la app no conserva los paréntesis, así que hay formas que dos árboles escriben igual. Se resuelven así
// (las dos lecturas calculan lo mismo):
// - `A >= x and A <= y` es "está entre" si cada extremo da un número o una fecha: cifra, pregunta, hoy u operaciones
//   con ellos (`. >= 0 and . <= ${p}`, `. >= today() - 396 and . <= today()`). Un extremo de texto, como el año actual
//   (`format-date(…)` da texto), deja dos requisitos (batería 12).
// - En una restricción, la pregunta actual citada por su nombre (`${p}` en la regla de p) es "la respuesta"; el nodo
//   guarda el nombre en `propia` para escribirla igual.
// - "No se marcan junto con otras" se lee también con la cuenta primero (`not(count-selected(.) > 1 and selected(…))`);
//   el orden queda en `cuentaAntes`.
// - Las comillas tipográficas (‘ ’ “ ”) se rectifican antes de leer (`parsing/comillas.ts`); la restricción lo avisa
//   con `comillasRectificadas`.
// - En "tiene la forma", un correo escrito de otra forma (`[^@\s]+@…`) es la parte correo y `[/]` es texto fijo; el
//   fragmento original queda en `ParteFormato.re` (ver `fragmentos.ts`).
// - `. != ${p}` es "la respuesta es distinta de" si ${p} es del mismo tipo que la pregunta; si no, una comparación.
// - `. = ${a} + ${b}` es "la respuesta es igual a la suma de" (con una sola pregunta, una comparación).
// - `string-length(A) > 0` es "tiene respuesta", igual que `string-length(A) >= 1`, `string-length(A) != 0` y, sobre
//   la respuesta, `. != ''`; las cuatro se escriben `string-length(A) > 0`. `int(A) = A` es "es un número entero".
// - `format-date(today(), '%Y')` es "el año actual".
// - `(selected(${p}, 'a') or …)` es "una pregunta es tal opción", aunque se haya armado con "se cumple alguna".
// - `if(…)` con solo categorías de una pregunta, cifras y 0 o '' al final es "lo que equivale"; un "según el caso"
//   anidado en "en otro caso" se lee como un caso más.
// - Una suma de equivalencias iguales es "la suma con equivalencias" (que escribe igual con "no cuentan" y con
//   "valen 0": se lee "valen 0"); una suma de tres o más valores, o de dos "lo que equivale", es "la suma de"; una
//   suma de dos valores cualesquiera es "operar dos valores". `((A + B) div 2)` es "el promedio de".
// =============================================================================

import { equalsExpr, type CompareOp, type Expr } from "../../../logic/ast";
import { parseExpressionStrict } from "../../../logic/parse";
import { rectificarComillas, tieneComillasTipograficas } from "../../../parsing/comillas";
import type { ContextoArmador, Equivalencia, Nodo, OpAritmetica, ParteFormato, Restriccion } from "../tipos";
import { ALIAS_CLASE, CLASES, FFECHA, FRAG_CORREO } from "./catalogo";
import { preguntaDe, repeticionDe } from "./contexto";
import { claseDeUnCaracter, correoAlInicio } from "./fragmentos";
import { absolutizarRutas } from "../../../reglas/motor/rutas";

class NoEsPieza extends Error {}
const no = (): never => {
  throw new NoEsPieza("no es de piezas");
};

type Llamada = Extract<Expr, { kind: "call" }>;
const esLlamada = (e: Expr | undefined, nombre?: string, n?: number): e is Llamada =>
  !!e && e.kind === "call" && (nombre === undefined || e.name === nombre) && (n === undefined || e.args.length === n);
const texto = (e: Expr | undefined): string | null => (e?.kind === "literal" && typeof e.value === "string" ? e.value : null);
const cifra = (e: Expr | undefined): number | null => (e?.kind === "literal" && typeof e.value === "number" ? e.value : null);
const nombreRef = (e: Expr | undefined): string | null => (e?.kind === "ref" ? e.name : null);
const igualesEq = (a: Equivalencia[], b: Equivalencia[]) =>
  a.length === b.length && a.every((e, i) => e.v === b[i]!.v && e.ops.join("\u0000") === b[i]!.ops.join("\u0000"));

/** Sumandos de una cadena `a + b + c` (asociativa a la izquierda); con `k`, como mucho k sumandos. */
function sumandos(e: Expr, k = Number.POSITIVE_INFINITY): Expr[] {
  const t: Expr[] = [];
  let cur = e;
  while (t.length < k - 1 && esLlamada(cur, "+", 2)) {
    t.unshift(cur.args[1]!);
    cur = cur.args[0]!;
  }
  t.unshift(cur);
  return t;
}

/** `selected(S, 'a') or selected(S, 'b')` con el mismo sujeto. */
function selecciones(e: Expr): { sujeto: Expr; ops: string[] } | null {
  const partes = e.kind === "logical" && e.op === "or" ? e.operands : [e];
  let sujeto: Expr | null = null;
  const ops: string[] = [];
  for (const p of partes) {
    if (!esLlamada(p, "selected", 2)) return null;
    // Una opción vacía (`selected(x, '')`) no es una categoría de la lista: no hay pieza que la nombre y se edita
    // como texto.
    const o = texto(p.args[1]);
    if (o === null || o === "") return null;
    if (sujeto && !equalsExpr(sujeto, p.args[0]!)) return null;
    sujeto = p.args[0]!;
    ops.push(o);
  }
  return sujeto ? { sujeto, ops } : null;
}

/** `if(selected(${p}, …), v1, if(…, v2, 0))`: las equivalencias de una pregunta y cómo termina. */
function equivalencias(e: Expr): { p: string; eq: Equivalencia[]; final: "cero" | "vacio" } | null {
  const eq: Equivalencia[] = [];
  let p: string | null = null;
  let cur = e;
  while (esLlamada(cur, "if", 3)) {
    const s = selecciones(cur.args[0]!);
    const nom = s ? nombreRef(s.sujeto) : null;
    const v = cifra(cur.args[1]);
    if (!s || !nom || (p && p !== nom) || v === null) return null;
    p = nom;
    eq.push({ ops: s.ops, v });
    cur = cur.args[2]!;
  }
  if (!p) return null;
  if (cifra(cur) === 0) return { p, eq, final: "cero" };
  if (texto(cur) === "") return { p, eq, final: "vacio" };
  return null;
}

/** Sumandos que son todos equivalencias iguales que terminan en 0: preguntas y filas comunes. */
function equivalenciasComunes(terminos: Expr[]): { ps: string[]; eq: Equivalencia[] } | null {
  const leidas = terminos.map(equivalencias);
  const primera = leidas[0];
  if (!primera || leidas.some((x) => !x || x.final !== "cero" || !igualesEq(x.eq, primera.eq))) return null;
  return { ps: leidas.map((x) => x!.p), eq: primera.eq };
}

const SIN_LLAVES = (e: Expr): Expr => {
  // Dentro del filtro de una ruta las preguntas van sin ${}: el lector las devuelve como `@campo`.
  switch (e.kind) {
    case "call":
      if (e.name === "@campo" && texto(e.args[0]) !== null) return { kind: "ref", name: texto(e.args[0])! };
      return { ...e, args: e.args.map(SIN_LLAVES) };
    case "compare": return { ...e, left: SIN_LLAVES(e.left), right: SIN_LLAVES(e.right) };
    case "logical": return { ...e, operands: e.operands.map(SIN_LLAVES) };
    case "not": return { ...e, operand: SIN_LLAVES(e.operand) };
    default: return e;
  }
};

// La raíz de la instancia puede ser cualquier nombre (settings name); por defecto, data. Entre la raíz y la repetición
// pueden ir los grupos que la contienen (`/data/Part1/miembros`): la repetición es el último tramo.
const REPETICION_EN_RUTA = /^\/[A-Za-z_][A-Za-z0-9_.-]*\/(?:[A-Za-z_][A-Za-z0-9_.-]*\/)*([A-Za-z_][A-Za-z0-9_]*)$/;
const RE_DECIMALES = /^\^-\?\[0-9\]\+\(\\\.\[0-9\]\{1,(\d+)\}\)\?\$$/;
const ESPECIALES = ".*+?^${}()|[]\\";

/** Partes de "tiene la forma" a partir de la expresión regular que escribe `reFormato`. */
export function leerFormato(pat: string): ParteFormato[] | null {
  if (!pat.startsWith("^") || !pat.endsWith("$") || pat.length < 3) return null;
  const s = pat.slice(1, -1);
  const clases = (Object.entries(CLASES) as [ParteFormato["cl"], { re: string | null }][])
    .filter((x): x is [ParteFormato["cl"], { re: string }] => x[1].re !== null)
    .sort((a, b) => b[1].re.length - a[1].re.length);
  const partes: ParteFormato[] = [];
  let i = 0;
  while (i < s.length) {
    const correo = correoAlInicio(s.slice(i));
    if (correo) {
      partes.push(correo === FRAG_CORREO ? { n: 1, cl: "correo" } : { n: 1, cl: "correo", re: correo });
      i += correo.length;
      continue;
    }
    // `\d` y `\S` son otra forma de escribir una clase (D4): se leen como ella y guardan cómo venían.
    const alias = Object.keys(ALIAS_CLASE).find((a) => s.startsWith(a, i));
    const clase: [ParteFormato["cl"], string, string | undefined] | null = alias
      ? [ALIAS_CLASE[alias]!, alias, alias]
      : ((c) => (c ? [c[0], c[1].re, undefined] : null))(clases.find(([, c]) => s.startsWith(c.re, i)));
    if (clase) {
      const [cl, frag, re] = clase;
      const conRe = re ? { re } : {};
      i += frag.length;
      if (s[i] === "+") {
        partes.push({ cl, n: 1, q: "min", ...conRe });
        i += 1;
        continue;
      }
      const m = /^\{(\d+)(,(\d*))?\}/.exec(s.slice(i));
      if (!m) return null;
      i += m[0].length;
      const n = Number(m[1]);
      if (m[2] === undefined) partes.push({ cl, n, ...conRe });
      else if (m[3] === "") partes.push({ cl, n, q: "min", ...conRe });
      else partes.push({ cl, n, m: Number(m[3]), q: "entre", ...conRe });
      continue;
    }
    let t = "";
    const inicio = i;
    let propio = false;
    while (i < s.length) {
      const uno = s[i] === "[" ? claseDeUnCaracter(s.slice(i)) : null;
      if (uno !== null) {
        // `[/]`: un solo carácter entre corchetes es ese carácter.
        t += uno;
        i += 3;
        propio = true;
      } else if (Object.keys(ALIAS_CLASE).some((a) => s.startsWith(a, i))) break;
      else if (s[i] === "\\" && i + 1 < s.length) {
        t += s[i + 1];
        i += 2;
      } else if (ESPECIALES.includes(s[i]!)) break;
      else t += s[i++];
    }
    if (!t) return null;
    // Con una cantidad detrás (`[0]{3}`) ya no es texto fijo: no se adivina.
    if (propio && (s[i] === "{" || s[i] === "+" || s[i] === "*" || s[i] === "?")) return null;
    partes.push(propio ? { n: 1, cl: "fijo", t, re: s.slice(inicio, i) } : { n: 1, cl: "fijo", t });
  }
  return partes.length ? partes : null;
}

class Lector {
  constructor(private readonly ctx: ContextoArmador) {}

  private tipoDe(nombre: string): string | null {
    return preguntaDe(this.ctx, nombre)?.tipo ?? null;
  }

  valor(e: Expr): Nodo {
    switch (e.kind) {
      case "current": return { k: "resp" };
      case "ref":
        // En una restricción, la pregunta actual citada por su nombre es la respuesta (E13).
        if (this.ctx.modo === "restriccion" && e.name === this.ctx.actual.nombre) return { k: "resp", propia: e.name };
        return { k: "preg", id: e.name };
      case "literal":
        if (typeof e.value === "number") return { k: "num", v: e.value };
        if (typeof e.value === "string") return { k: "txt", v: e.value };
        return no();
      case "call": return this.llamada(e);
      default: return no();
    }
  }

  private llamada(e: Llamada): Nodo {
    const a = e.args;
    const v = (x: Expr | undefined) => (x ? this.valor(x) : no());
    const n = a.length;
    switch (e.name) {
      case "today": return n === 0 ? { k: "hoy" } : no();
      case "now": return n === 0 ? { k: "ahora" } : no();
      case "random": return n === 0 ? { k: "azar" } : no();
      case "uuid": return n === 0 ? { k: "uuid" } : no();
      case "position": return n === 1 && esLlamada(a[0], "@padre", 0) ? { k: "vuelta" } : no();
      case "format-date": {
        const ff = texto(a[1]);
        if (n !== 2 || ff === null) return no();
        if (esLlamada(a[0], "today", 0) && ff === "%Y") return { k: "anio" };
        return FFECHA.some((f) => f[0] === ff) ? { k: "fechaComo", a: v(a[0]), ff } : no();
      }
      case "if": {
        if (n !== 3) return no();
        const eq = equivalencias(e);
        if (eq) return { k: "equivale", p1: eq.p, eq: eq.eq, resto: eq.final === "cero" ? "cero" : "no" };
        const sorteo = this.sorteo(e);
        if (sorteo) return sorteo;
        const casos: { c: Nodo | null; v: Nodo | null }[] = [];
        let cur: Expr = e;
        while (esLlamada(cur, "if", 3)) {
          casos.push({ c: this.condicion(cur.args[0]!), v: v(cur.args[1]) });
          cur = cur.args[2]!;
        }
        return { k: "si", casos, sino: v(cur) };
      }
      case "+": {
        if (n !== 2) return no();
        const terminos = sumandos(e);
        const comunes = terminos.length >= 2 ? equivalenciasComunes(terminos) : null;
        if (comunes) return { k: "sumaP", ps: comunes.ps, eq: comunes.eq, resto: "cero" };
        const items = terminos.map((t) => this.valor(t));
        if (items.length >= 3 || items.every((i) => i.k === "equivale")) return { k: "sumaDe", items };
        return this.arit(e);
      }
      case "div": {
        if (n !== 2) return no();
        // `sum(${x}) div count(${rep})`: el promedio de una pregunta en todas las vueltas de su repetición.
        const pv = nombreRef(esLlamada(a[0], "sum", 1) ? a[0].args[0] : undefined);
        const rv = nombreRef(esLlamada(a[1], "count", 1) ? a[1].args[0] : undefined);
        if (pv && rv && repeticionDe(this.ctx, pv) === rv) return { k: "promedioV", pr: pv };
        const prom = this.promedio(a[0]!, a[1]!);
        if (prom) return prom;
        const k = cifra(a[1]);
        if (k !== null && Number.isInteger(k) && k >= 2) {
          const terminos = sumandos(a[0]!, k);
          if (terminos.length === k) return { k: "promedioDe", items: terminos.map((t) => this.valor(t)) };
        }
        return this.arit(e);
      }
      case "-": {
        if (n !== 2) return no();
        // `today() - 30`: hoy menos N días (D3).
        const d = cifra(a[1]);
        if (esLlamada(a[0], "today", 0) && d !== null && Number.isInteger(d) && d >= 0) return { k: "haceDias", n: d };
        // `today() - ${fecha}` (el cálculo guiado de días): los días entre esa fecha y hoy.
        const fd = nombreRef(a[1]);
        if (esLlamada(a[0], "today", 0) && fd && this.esFecha(fd)) return { k: "dias", a: { k: "preg", id: fd }, b: { k: "hoy" } };
        return this.arit(e);
      }
      case "*": case "mod": return n === 2 ? this.arit(e) : no();
      case "round": {
        const d = cifra(a[1]);
        if (n !== 2 || d === null || !Number.isInteger(d) || d < 0) return no();
        const x = a[0]!;
        if (d === 0 && esLlamada(x, "*", 2) && cifra(x.args[1]) === 1440) {
          const dif = this.diferenciaDeFechas(x.args[0]!);
          if (dif) return { k: "minutos", a: dif.a, b: dif.b };
        }
        return { k: "redondear", a: v(x), n: d };
      }
      case "int": {
        if (n !== 1) return no();
        const x = a[0]!;
        const dif = this.diferenciaDeFechas(x);
        if (dif) return { k: "dias", a: dif.a, b: dif.b };
        if (esLlamada(x, "div", 2) && cifra(x.args[1]) === 365.25) {
          const r = x.args[0]!;
          // Con `date()` (los bloques) o sin él (el cálculo guiado).
          if (esLlamada(r, "-", 2) && esLlamada(r.args[0], "today", 0) && (esLlamada(r.args[1], "date", 1) || nombreRef(r.args[1]))) {
            const pf = esLlamada(r.args[1], "date", 1) ? nombreRef(r.args[1].args[0]) : nombreRef(r.args[1]);
            if (pf && (esLlamada(r.args[1], "date", 1) || this.esFecha(pf))) return { k: "edad", pf };
          }
        }
        return { k: "entero", a: v(x) };
      }
      case "number": return n === 1 ? { k: "comoNumero", a: v(a[0]) } : no();
      case "once": return n === 1 ? { k: "unaVez", a: v(a[0]) } : no();
      case "coalesce": return n === 2 ? { k: "primero", a: v(a[0]), b: v(a[1]) } : no();
      // Un concat de tres o más textos es "unir" dentro de "unir", de izquierda a derecha (D5).
      case "concat": {
        if (n < 2) return no();
        return { k: "unirTextos", items: a.map((x) => this.valor(x)) };
      }
      case "string-length": return n === 1 ? { k: "largo", a: v(a[0]) } : no();
      // substr(t, i, f) cuenta desde 0: la pieza dice "del i + 1 al f". Con `X - 1` como inicio, "del X".
      case "substr": {
        if (n !== 3) return no();
        const i = cifra(a[1]);
        const lo = i !== null && Number.isInteger(i) && i >= 0 ? { k: "num" as const, v: i + 1 }
          : esLlamada(a[1], "-", 2) && cifra(a[1].args[1]) === 1 ? v(a[1].args[0]) : null;
        return lo ? { k: "parte", a: v(a[0]), lo, hi: v(a[2]) } : no();
      }
      case "date-time": return n === 1 ? { k: "fechaHora", a: v(a[0]) } : no();
      case "format-date-time": {
        const ff = texto(a[1]);
        return n === 2 && ff !== null && FFECHA.some((f) => f[0] === ff) ? { k: "fechaHoraComo", a: v(a[0]), ff } : no();
      }
      case "max": case "min": case "sum": {
        const [enTodas, enLasQue] = e.name === "max" ? ["mayorV", "mayorDonde"] as const
          : e.name === "min" ? ["menorV", "menorDonde"] as const : ["sumaV", "sumaDonde"] as const;
        if (n === 1 && nombreRef(a[0])) return { k: enTodas, pr: nombreRef(a[0]) };
        // `sum(/data/…/rep[cond]/campo)`: en las vueltas que cumplen (C7).
        const donde = n === 1 && esLlamada(a[0], "@ruta", 3) ? this.campoDonde(a[0]) : null;
        if (donde) return { k: enLasQue, ...donde };
        // `max(a, b, c)`: el mayor de varios valores sueltos (D5).
        if (n >= 2 && e.name !== "sum") return { k: e.name === "max" ? "mayorDe" : "menorDe", items: a.map((x) => this.valor(x)) };
        return no();
      }
      case "count": {
        if (n !== 1) return no();
        if (nombreRef(a[0])) return { k: "cuantasV", rep: nombreRef(a[0]) };
        const r = a[0]!;
        if (esLlamada(r, "@ruta", 3) && texto(r.args[2]) === "") {
          const rep = REPETICION_EN_RUTA.exec(texto(r.args[0]) ?? "")?.[1];
          if (rep) return { k: "cuentaDonde", rep, c: this.condicion(SIN_LLAVES(r.args[1]!)) };
        }
        return no();
      }
      case "@ruta": {
        const d = n === 3 ? this.campoDonde(e) : null;
        return d ? { k: "donde", ...d } : no();
      }
      case "join": {
        const sep = texto(a[0]);
        return n === 2 && sep !== null && nombreRef(a[1]) ? { k: "juntarV", pr: nombreRef(a[1]), sep } : no();
      }
      case "indexed-repeat": {
        const pr = nombreRef(a[0]);
        if (n !== 3 || !pr || !nombreRef(a[1]) || repeticionDe(this.ctx, pr) !== nombreRef(a[1])) return no();
        return { k: "enVuelta", pr, lugar: v(a[2]) };
      }
      case "pulldata": {
        const [tabla, col, clave] = [texto(a[0]), texto(a[1]), texto(a[2])];
        if (n !== 4 || !tabla || !col || !clave) return no();
        return { k: "tabla", tabla, col, clave, a: v(a[3]) };
      }
      case "count-selected": return n === 1 && nombreRef(a[0]) ? { k: "contar", pm: nombreRef(a[0]) } : no();
      case "selected-at": {
        const pm = nombreRef(a[0]);
        const l = a[1];
        if (n !== 2 || !pm) return no();
        // Un lugar fijo contado desde 0 (`selected-at(${p}, 0)`) es "la que va en el lugar 1" (D5).
        const k = cifra(l);
        if (k !== null && Number.isInteger(k) && k >= 0) return { k: "opcionN", pm, lugar: { k: "num", v: k + 1 } };
        if (!esLlamada(l, "-", 2) || cifra(l.args[1]) !== 1) return no();
        return { k: "opcionN", pm, lugar: v(l.args[0]) };
      }
      case "jr:choice-name": {
        const pc = nombreRef(a[0]);
        const pm = /^\$\{([^}]+)\}$/.exec(texto(a[1]) ?? "")?.[1];
        return n === 2 && pc && pm ? { k: "textoOp", pc, pm } : no();
      }
      default: return no();
    }
  }

  /** `/raiz/…/rep[cond]/campo` con el campo en esa repetición: la pregunta y la condición. */
  private campoDonde(r: Llamada): { pr: string; c: Nodo } | null {
    const rep = REPETICION_EN_RUTA.exec(texto(r.args[0]) ?? "")?.[1];
    const pr = /^\/([A-Za-z_][A-Za-z0-9_]*)$/.exec(texto(r.args[2]) ?? "")?.[1];
    if (!rep || !pr || repeticionDe(this.ctx, pr) !== rep) return null;
    return { pr, c: this.condicion(SIN_LLAVES(r.args[1]!)) };
  }

  /** `count(/raiz/…/rep[cond])` sobre la repetición de la pregunta actual: la condición. */
  private vueltasQueCumplen(l: Expr): Nodo | null {
    const rep = this.ctx.actual.repeticion;
    if (!rep || !esLlamada(l, "count", 1)) return null;
    const r = l.args[0]!;
    if (!esLlamada(r, "@ruta", 3) || texto(r.args[2]) !== "") return null;
    if (REPETICION_EN_RUTA.exec(texto(r.args[0]) ?? "")?.[1] !== rep) return null;
    return this.condicion(SIN_LLAVES(r.args[1]!));
  }

  /** `count(/raiz/…/rep[pregunta = current()])` sobre la repetición y la pregunta actuales ("no se repite"). */
  private esUnicaEntreVueltas(l: Expr): boolean {
    const rep = this.ctx.actual.repeticion;
    if (!rep || !esLlamada(l, "count", 1)) return false;
    const r = l.args[0]!;
    if (!esLlamada(r, "@ruta", 3) || texto(r.args[2]) !== "") return false;
    if (REPETICION_EN_RUTA.exec(texto(r.args[0]) ?? "")?.[1] !== rep) return false;
    const f = SIN_LLAVES(r.args[1]!);
    return f.kind === "compare" && f.op === "=" && nombreRef(f.left) === this.ctx.actual.nombre && esLlamada(f.right, "current", 0);
  }

  private arit(e: Llamada): Nodo {
    return { k: "arit", a: this.valor(e.args[0]!), aop: e.name as OpAritmetica, b: this.valor(e.args[1]!) };
  }

  /** `decimal-date-time(B) - decimal-date-time(A)`. */
  private diferenciaDeFechas(x: Expr): { a: Nodo; b: Nodo } | null {
    if (!esLlamada(x, "-", 2)) return null;
    const [b, a] = x.args;
    if (!esLlamada(b, "decimal-date-time", 1) || !esLlamada(a, "decimal-date-time", 1)) return null;
    return { a: this.valor(a.args[0]!), b: this.valor(b.args[0]!) };
  }

  /** `((suma de equivalencias) div (cuántas cuentan))`. */
  /** Pregunta de fecha (sin hora o con ella): solo entonces `today() - ${x}` son días. */
  private esFecha(nombre: string): boolean {
    const t = preguntaDe(this.ctx, nombre)?.tipo;
    return t === "date" || t === "datetime";
  }

  /** `if(int(X * k) = 0, A, if(int(X * k) = 1, B, C))` con el mismo X y k = cantidad de valores: uno al azar. */
  private sorteo(e: Expr): Nodo | null {
    const conds: Expr[] = [];
    const vals: Expr[] = [];
    let cur: Expr = e;
    while (esLlamada(cur, "if", 3)) { conds.push(cur.args[0]!); vals.push(cur.args[1]!); cur = cur.args[2]!; }
    vals.push(cur);
    const k = vals.length;
    let azar: Expr | null = null;
    for (const [j, c] of conds.entries()) {
      if (!(c.kind === "compare" && c.op === "=" && cifra(c.right) === j && esLlamada(c.left, "int", 1))) return null;
      const m = c.left.args[0];
      if (!esLlamada(m, "*", 2) || cifra(m.args[1]) !== k) return null;
      if (azar && !equalsExpr(azar, m.args[0]!)) return null;
      azar = m.args[0]!;
    }
    if (!azar || k < 2) return null;
    return { k: "sorteo", a: this.valor(azar), items: vals.map((x) => this.valor(x)) };
  }

  private promedio(num: Expr, den: Expr): Nodo | null {
    const arriba = sumandos(num);
    const abajo = sumandos(den);
    if (arriba.length !== abajo.length) return null;
    const comunes = equivalenciasComunes(arriba);
    if (!comunes) return null;
    const todas = comunes.eq.flatMap((e) => e.ops);
    const cuentaCero = abajo.every((t, i) => {
      if (!esLlamada(t, "if", 3) || cifra(t.args[1]) !== 1 || cifra(t.args[2]) !== 0) return false;
      const c = t.args[0]!;
      return c.kind === "compare" && c.op === "!=" && nombreRef(c.left) === comunes.ps[i] && texto(c.right) === "";
    });
    const cuentaNo = abajo.every((t, i) => {
      if (!esLlamada(t, "if", 3) || cifra(t.args[1]) !== 1 || cifra(t.args[2]) !== 0) return false;
      const s = selecciones(t.args[0]!);
      return !!s && nombreRef(s.sujeto) === comunes.ps[i] && s.ops.join("\u0000") === todas.join("\u0000");
    });
    if (!cuentaCero && !cuentaNo) return null;
    return { k: "promedio", ps: comunes.ps, eq: comunes.eq, resto: cuentaCero ? "cero" : "no" };
  }

  condicion(e: Expr): Nodo {
    const restriccion = this.ctx.modo === "restriccion";
    const tipoActual = this.ctx.actual.tipo;
    switch (e.kind) {
      case "logical": {
        const ops = e.operands;
        if (e.op === "and") {
          const [x, y] = ops;
          if (ops.length === 2 && x!.kind === "compare" && y!.kind === "compare" && x!.op === ">=" && y!.op === "<="
            && equalsExpr(x!.left, y!.left)) {
            // `count-selected(.) >= 1 and count-selected(.) <= 3` no es "está entre": son "marca al menos" y "como máximo".
            const entre = intentar((): Nodo => ({ k: "entre", a: this.valor(x!.left), lo: this.valor(x!.right), hi: this.valor(y!.right) }));
            if (entre && extremo(entre.lo) && extremo(entre.hi)) return entre;
          }
          const distintas = ops.map((o) => this.distintaDe(o));
          const propia = distintas[0]?.propia;
          if (restriccion && distintas.every((d) => d !== null && d.propia === propia)) {
            const ps = distintas.map((d) => d!.p);
            return propia ? { k: "distinta", ps, propia } : { k: "distinta", ps };
          }
          return { k: "y", items: ops.map((o) => this.condicion(o)) };
        }
        const s = selecciones(e);
        const p1 = s ? nombreRef(s.sujeto) : null;
        if (s && p1) return { k: "esOpcion", p1, ops: s.ops };
        return { k: "o", items: ops.map((o) => this.condicion(o)) };
      }
      case "not": {
        const x = e.operand;
        if (x.kind === "logical" && x.op === "and" && x.operands.length === 2) {
          // Las opciones primero (como escribe la pieza) o la cuenta primero (como la escriben muchos formularios).
          const esCuenta = (c: Expr) => c.kind === "compare" && c.op === ">" && esLlamada(c.left, "count-selected", 1)
            && c.left.args[0]!.kind === "current" && cifra(c.right) === 1;
          const cuentaAntes = esCuenta(x.operands[0]!);
          const [sel, cuenta] = cuentaAntes ? [x.operands[1]!, x.operands[0]!] : [x.operands[0]!, x.operands[1]!];
          const s = selecciones(sel);
          if (s && s.sujeto.kind === "current" && esCuenta(cuenta)) return cuentaAntes ? { k: "sola", ops: s.ops, cuentaAntes } : { k: "sola", ops: s.ops };
        }
        return { k: "no", x: this.condicion(x) };
      }
      case "compare": return this.comparacion(e.op, e.left, e.right, restriccion, tipoActual);
      case "call": {
        if (e.name === "selected" && e.args.length === 2) {
          const s = selecciones(e);
          if (s?.sujeto.kind === "current") return { k: "incluye", opcion: s.ops[0]! };
          const p1 = s ? nombreRef(s.sujeto) : null;
          if (s && p1) return { k: "esOpcion", p1, ops: s.ops };
          return no();
        }
        if ((e.name === "contains" || e.name === "starts-with") && e.args.length === 2) {
          return { k: e.name === "contains" ? "contiene" : "empiezaCon", a: this.valor(e.args[0]!), b: this.valor(e.args[1]!) };
        }
        if (e.name === "regex" && e.args.length === 2) {
          const pat = texto(e.args[1]);
          if (pat === null) return no();
          const dec = RE_DECIMALES.exec(pat);
          if (dec) return { k: "decimales", a: this.valor(e.args[0]!), n: Number(dec[1]) };
          const partes = leerFormato(pat);
          return partes ? { k: "formato", a: this.valor(e.args[0]!), fmt: "propio", partes } : no();
        }
        return no();
      }
      default: return no();
    }
  }

  /** `. != ${p}` con ${p} del tipo de la pregunta: el nombre de p (y el de la actual si se citó por nombre). */
  private distintaDe(e: Expr): { p: string; propia?: string } | null {
    if (e.kind !== "compare" || e.op !== "!=") return null;
    const yo = nombreRef(e.left);
    if (e.left.kind !== "current" && yo !== this.ctx.actual.nombre) return null;
    const p = nombreRef(e.right);
    if (!p || p === this.ctx.actual.nombre || this.tipoDe(p) !== this.ctx.actual.tipo) return null;
    return yo ? { p, propia: yo } : { p };
  }

  private comparacion(op: CompareOp, l: Expr, r: Expr, restriccion: boolean, tipoActual: string): Nodo {
    const k = cifra(r);
    if (restriccion && op === "=" && k === 1 && this.esUnicaEntreVueltas(l)) return { k: "unica" };
    // `count(…/rep[cond]) <= N` en la repetición de la pregunta: como máximo N vueltas cumplen (C5).
    if (restriccion && op === "<=" && k !== null && Number.isInteger(k) && k >= 0) {
      const c = this.vueltasQueCumplen(l);
      if (c) return { k: "maxVueltas", n: k, c };
    }
    if (esLlamada(l, "count-selected", 1) && l.args[0]!.kind === "current") {
      if (k === null || !Number.isInteger(k)) return no();
      if (op === "=") return { k: "exacto", n: k };
      if (op === "<=") return { k: "max", n: k };
      if (op === ">=") return { k: "min", n: k };
      return no();
    }
    if (esLlamada(l, "string-length", 1) && ((op === ">" && k === 0) || (op === ">=" && k === 1) || (op === "!=" && k === 0))) {
      return { k: "llena", a: this.valor(l.args[0]!) };
    }
    // `. != ''` (o al revés) es "tiene respuesta" sobre la respuesta: se escribe `string-length(.) > 0`, que vale lo
    // mismo. Con otro sujeto (`${p} != ''`, una búsqueda en una tabla) queda la comparación, que se escribe igual.
    if (op === "!=" && (texto(r) === "" || texto(l) === "")) {
      const sujeto = this.valor(texto(r) === "" ? l : r);
      if (sujeto.k === "resp") return { k: "llena", a: sujeto };
    }
    if (op === "=" && esLlamada(l, "int", 1) && equalsExpr(l.args[0]!, r)) return { k: "esEntero", a: this.valor(r) };
    if (restriccion) {
      const d = this.distintaDe({ kind: "compare", op, left: l, right: r });
      if (d) return d.propia ? { k: "distinta", ps: [d.p], propia: d.propia } : { k: "distinta", ps: [d.p] };
      if (op === "=" && l.kind === "current" && (tipoActual === "integer" || tipoActual === "decimal")) {
        const t = sumandos(r);
        const ps = t.map(nombreRef);
        if (t.length >= 2 && ps.every((x) => x !== null)) return { k: "sumaIgual", ps: ps as string[] };
      }
    }
    return { k: "cmp", a: this.valor(l), op, b: this.valor(r) };
  }
}

// Extremos de "está entre": valores que dan un número o una fecha. El texto (el año actual, una fecha escrita como,
// un texto) no entra: se lee como dos requisitos, igual que la batería 12.
const EXTREMOS = new Set<Nodo["k"]>([
  "num", "preg", "resp", "hoy", "ahora", "vuelta", "largo", "contar", "cuantasV", "sumaV", "mayorV", "menorV",
  "dias", "minutos", "edad", "entero", "redondear", "comoNumero", "haceDias",
]);
function extremo(n: Nodo | null | undefined): boolean {
  if (!n) return false;
  if (n.k === "arit") return extremo(n.a) && extremo(n.b);
  return EXTREMOS.has(n.k);
}

/** Texto listo para leer: las comillas tipográficas pasan a rectas (ODK no las reconoce). */
function rectificar(texto: string): { texto: string; rectificada: boolean } {
  return tieneComillasTipograficas(texto) ? { texto: rectificarComillas(texto), rectificada: true } : { texto, rectificada: false };
}

/** Una ruta relativa a una repetición (`../../miembros[…]`, como se escribe a mano) se lee como la absoluta. */
function parsear(texto: string): Expr | null {
  try {
    return parseExpressionStrict(absolutizarRutas(texto));
  } catch {
    return null;
  }
}

function intentar<T>(f: () => T): T | null {
  try {
    return f();
  } catch (e) {
    if (e instanceof NoEsPieza) return null;
    throw e;
  }
}

/** Lee una expresión como piezas. null si está vacía o si algo no es de piezas. */
export function deXlsform(textoXls: string, ctx: ContextoArmador): Nodo | null {
  if (!textoXls.trim()) return null;
  const e = parsear(rectificar(textoXls).texto);
  if (!e) return null;
  const l = new Lector(ctx);
  if (ctx.modo === "restriccion") return intentar(() => l.condicion(e));
  return intentar(() => l.valor(e)) ?? intentar(() => l.condicion(e));
}

/** Separa `if(cuando, regla, true())` (o `true` sin paréntesis, como lo reescribe la app) en regla y condición. */
export function leerRestriccion(textoXls: string, ctx: ContextoArmador): Restriccion | null {
  if (!textoXls.trim()) return { regla: null, cuando: null };
  const { texto: limpio, rectificada } = rectificar(textoXls);
  const e = parsear(limpio);
  if (!e) return null;
  const l = new Lector(ctx);
  const aviso = rectificada ? { comillasRectificadas: true } : {};
  if (esLlamada(e, "if", 3) && e.args[2]!.kind === "literal" && e.args[2]!.value === true) {
    const [c, r] = e.args;
    return intentar((): Restriccion => ({ regla: l.condicion(r!), cuando: l.condicion(c!), ...aviso }));
  }
  return intentar((): Restriccion => ({ regla: l.condicion(e), cuando: null, ...aviso }));
}
