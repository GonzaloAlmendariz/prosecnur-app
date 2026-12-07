// =============================================================================
// piezas/modelo/escritura.ts — del árbol de piezas a la expresión XLSForm
// =============================================================================
// Port de `xls`, `reFmt` y `paren` del prototipo. Un hueco se escribe "…" y deja la escritura incompleta. Un selector
// sin elegir (pregunta, opción, repetición) cuenta como hueco: el prototipo no lo necesitaba porque sus piezas
// traían una pregunta de su proyecto de práctica.
// Las sumas y promedios se escriben entre paréntesis propios para que dentro de otra operación no cambien de
// significado (batería 46).
// Un control de la pieza se da por elegido solo con `elegido`/`elegidos`: "", un texto en blanco, null, [] o una lista
// con una opción en blanco son un hueco. Un `??` o un `||` sueltos dejaban pasar "" y escribían
// `count(/data/[1 > 0])` como regla completa. Los opcionales (un texto fijo vacío, el separador de "juntar las
// respuestas") no pasan por ellos. Una cifra sin escribir ("un número" recién puesto, la cantidad de opciones, los
// decimales) también es un hueco: nunca se escribe 0 ni NaN en su lugar.
// =============================================================================

import type { ContextoArmador, Escritura, Nodo, ParteFormato, Restriccion } from "../tipos";
import { ALIAS_CLASE, CLASES, FRAG_CORREO } from "./catalogo";
import { repeticionDe } from "./contexto";
import { esCorreo, textoDeFijo } from "./fragmentos";

export const HUECO = "…";

/** Texto literal de XLSForm: comillas simples; dobles si el texto trae una simple. */
export function literalXls(s: string): string {
  return s.includes("'") && !s.includes('"') ? `"${s}"` : `'${s}'`;
}

const escaparRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Expresión regular (sin anclas) de las partes de "tiene la forma". */
export function reFormato(partes: ParteFormato[]): string {
  return partes
    .map((p) => {
      // Un fragmento que venía en la regla abierta se devuelve tal cual mientras diga lo mismo (E13).
      if (p.cl === "fijo") return p.re && textoDeFijo(p.re) === String(p.t ?? "") ? p.re : escaparRe(String(p.t ?? ""));
      if (p.cl === "correo") return p.re && esCorreo(p.re) ? p.re : FRAG_CORREO;
      const cant = p.q === "min" ? (p.n <= 1 ? "+" : `{${p.n},}`) : p.q === "entre" ? `{${p.n},${Math.max(p.n, p.m ?? p.n)}}` : `{${p.n}}`;
      // `\d` o `\S` de la regla abierta se devuelven igual mientras la parte siga siendo de esa clase (D4).
      return `${p.re && ALIAS_CLASE[p.re] === p.cl ? p.re : CLASES[p.cl].re}${cant}`;
    })
    .join("");
}

/** Un control de la pieza con algo elegido: texto que no está en blanco. */
export function elegido(v: unknown): v is string {
  return typeof v === "string" && v.trim() !== "";
}

/** Un control de varias opciones con al menos una elegida y ninguna en blanco. */
export function elegidos(vs: unknown): vs is string[] {
  return Array.isArray(vs) && vs.length > 0 && vs.every(elegido);
}

export const reDecimales = (n: number) => `^-?[0-9]+(\\.[0-9]{1,${n}})?$`;

class Escritor {
  completa = true;
  /**
   * Dentro del filtro de "como máximo N vueltas cumplen que", "la respuesta" es la pregunta actual en cada vuelta: se
   * cita por su nombre (`.` ahí sería la vuelta entera).
   */
  private respEnFiltro = false;
  constructor(private readonly ctx: ContextoArmador) {}

  /** Raíz de la instancia para las rutas con filtro (columna name de settings; "data" por defecto). */
  private raiz(): string { return this.ctx.raiz?.trim() || "data"; }
  /** `/raiz/grupo/repeticion`: con los grupos que la contienen, porque Kobo no encuentra la repetición sin ellos. */
  private rutaRepeticion(rep: string | null): string {
    const camino = rep ? this.ctx.rutasRepeticion?.[rep] : undefined;
    return `/${this.raiz()}/${camino || this.eleccion(rep)}`;
  }

  /** Dentro del filtro, solo las preguntas de esa repetición van sin ${}: un nombre suelto se busca dentro de la vuelta. */
  private sinLlaves(s: string, rep: string | null): string {
    return s.replace(/\$\{([A-Za-z0-9_.-]+)\}/g, (todo, nombre: string) => (rep && repeticionDe(this.ctx, nombre) === rep ? nombre : todo));
  }

  private falta(): string {
    this.completa = false;
    return HUECO;
  }

  private ref(nombre: string | null | undefined): string {
    return elegido(nombre) ? `\${${nombre}}` : this.falta();
  }

  /** Lo elegido en un control (operador, formato, repetición) tal cual, o un hueco. */
  private eleccion(v: string | null | undefined): string {
    return elegido(v) ? v : this.falta();
  }

  /** Lo elegido como texto literal de XLSForm (una opción, un archivo, una columna), o un hueco. */
  private literal(v: string | null | undefined): string {
    return elegido(v) ? literalXls(v) : this.falta();
  }

  /** Las opciones o preguntas elegidas; sin ninguna, o con una en blanco, la escritura queda incompleta. */
  private varios(vs: string[] | null | undefined): string[] | null {
    if (elegidos(vs)) return vs;
    this.falta();
    return null;
  }

  /** Una cifra de la pieza (cantidad de opciones, decimales), o un hueco. */
  private cifra(v: unknown): string {
    return typeof v === "number" && Number.isFinite(v) ? String(v) : this.falta();
  }

  /** Requisitos de una pila o valores de una lista: sin ninguno no hay qué escribir. */
  private filas(items: (Nodo | null)[] | undefined): (Nodo | null)[] | null {
    if (Array.isArray(items) && items.length > 0) return items;
    this.falta();
    return null;
  }

  private sel(p: string | null | undefined, ops: string[]): string {
    return ops.map((o) => `selected(${this.ref(p)}, ${literalXls(o)})`).join(" or ");
  }

  /** Una condición dentro de "y" u "o": los grupos y "está entre" van entre paréntesis. */
  private paren(i: Nodo | null): string {
    return i && (i.k === "y" || i.k === "o" || i.k === "entre") ? `(${this.x(i)})` : this.x(i);
  }

  x(n: Nodo | null | undefined): string {
    if (!n) return this.falta();
    const x = (h: Nodo | null | undefined) => this.x(h);
    switch (n.k) {
      // La pregunta actual citada por su nombre en la regla abierta se sigue citando así.
      case "resp": return n.propia ? this.ref(n.propia) : this.respEnFiltro ? this.ref(this.ctx.actual.nombre) : ".";
      case "preg": return this.ref(n.id);
      case "num": return typeof n.v === "number" && Number.isFinite(n.v) ? String(n.v) : this.falta();
      case "txt": return literalXls(String(n.v ?? ""));
      case "hoy": return "today()";
      case "anio": return "format-date(today(), '%Y')";
      case "entre": return `${x(n.a)} >= ${x(n.lo)} and ${x(n.a)} <= ${x(n.hi)}`;
      case "cmp": return `${x(n.a)} ${this.eleccion(n.op)} ${x(n.b)}`;
      case "llena": return `string-length(${x(n.a)}) > 0`;
      case "formato": {
        if (!n.partes?.length) return this.falta();
        return `regex(${x(n.a)}, ${literalXls(`^${reFormato(n.partes)}$`)})`;
      }
      case "y": return this.filas(n.items)?.map((i) => this.paren(i)).join(" and ") ?? HUECO;
      case "o": return this.filas(n.items)?.map((i) => this.paren(i)).join(" or ") ?? HUECO;
      case "no": return `not(${x(n.x)})`;
      case "sola": {
        const ops = this.varios(n.ops);
        if (!ops) return HUECO;
        const sel = ops.map((o) => `selected(., ${literalXls(o)})`);
        const marcadas = sel.length > 1 ? `(${sel.join(" or ")})` : sel[0];
        return n.cuentaAntes ? `not(count-selected(.) > 1 and ${marcadas})` : `not(${marcadas} and count-selected(.) > 1)`;
      }
      case "exacto": return `count-selected(.) = ${this.cifra(n.n)}`;
      case "max": return `count-selected(.) <= ${this.cifra(n.n)}`;
      case "min": return `count-selected(.) >= ${this.cifra(n.n)}`;
      case "distinta": {
        const yo = n.propia ? this.ref(n.propia) : ".";
        return this.varios(n.ps)?.map((p) => `${yo} != ${this.ref(p)}`).join(" and ") ?? HUECO;
      }
      case "sumaIgual": {
        const ps = this.varios(n.ps);
        return ps ? `. = ${ps.map((p) => this.ref(p)).join(" + ")}` : HUECO;
      }
      case "marcada": return `selected(${this.ref(n.pm)}, ${this.literal(n.opm)})`;
      case "si": {
        const casos = n.casos ?? [];
        if (!casos.length) return this.falta();
        return casos.reduceRight((acc, c) => `if(${x(c.c)}, ${x(c.v)}, ${acc})`, x(n.sino));
      }
      case "arit": return `(${x(n.a)} ${this.eleccion(n.aop)} ${x(n.b)})`;
      // Sin cifra la pieza está a medio armar, como "un número" con el campo vacío: no se escribe un 0 que nadie eligió.
      case "redondear": return `round(${x(n.a)}, ${this.cifra(n.n)})`;
      case "primero": return `coalesce(${x(n.a)}, ${x(n.b)})`;
      case "entero": return `int(${x(n.a)})`;
      case "comoNumero": return `number(${x(n.a)})`;
      case "azar": return "random()";
      case "unaVez": return `once(${x(n.a)})`;
      case "mayorV": return `max(${this.ref(n.pr)})`;
      case "menorV": return `min(${this.ref(n.pr)})`;
      case "juntarV": return `join(${literalXls(n.sep ?? "")}, ${this.ref(n.pr)})`;
      case "enVuelta": return `indexed-repeat(${this.ref(n.pr)}, ${this.ref(repeticionDe(this.ctx, n.pr))}, ${x(n.lugar)})`;
      case "ahora": return "now()";
      case "dias": return `int(decimal-date-time(${x(n.b)}) - decimal-date-time(${x(n.a)}))`;
      case "fechaComo": return `format-date(${x(n.a)}, ${this.literal(n.ff)})`;
      case "uuid": return "uuid()";
      case "tabla": {
        return `pulldata(${this.literal(n.tabla)}, ${this.literal(n.col)}, ${this.literal(n.clave)}, ${x(n.a)})`;
      }
      case "esOpcion": {
        const ops = this.varios(n.ops);
        if (!elegido(n.p1)) return this.falta();
        return ops ? `(${this.sel(n.p1, ops)})` : HUECO;
      }
      case "contarEn": {
        const ps = this.varios(n.ps);
        const ops = this.varios(n.ops);
        return ps && ops ? ps.map((p) => `if(${this.sel(p, ops)}, 1, 0)`).join(" + ") : HUECO;
      }
      case "promedio": case "sumaP": case "equivale": return this.equivalencias(n);
      case "esEntero": return `int(${x(n.a)}) = ${x(n.a)}`;
      case "decimales": {
        const d = this.cifra(n.n);
        return `regex(${x(n.a)}, ${d === HUECO ? HUECO : literalXls(reDecimales(Number(d)))})`;
      }
      case "incluye": return `selected(., ${this.literal(n.opcion)})`;
      case "contar": return `count-selected(${this.ref(n.pm)})`;
      // Un lugar fijo se escribe ya contado desde 0 ("el 2" es 1), como lo escriben los formularios (D5).
      case "opcionN": {
        const l = n.lugar;
        const desde = l?.k === "num" && typeof l.v === "number" && Number.isInteger(l.v) && l.v >= 1 ? String(l.v - 1) : `${x(l)} - 1`;
        return `selected-at(${this.ref(n.pm)}, ${desde})`;
      }
      case "textoOp": return `jr:choice-name(${this.ref(n.pc)}, ${elegido(n.pm) ? literalXls(`\${${n.pm}}`) : this.falta()})`;
      case "vuelta": return "position(..)";
      case "sumaV": return `sum(${this.ref(n.pr)})`;
      case "promedioV": return `(sum(${this.ref(n.pr)}) div count(${this.ref(repeticionDe(this.ctx, n.pr))}))`;
      case "cuantasV": return `count(${this.ref(n.rep)})`;
      case "donde": {
        // Dentro del filtro de la ruta, las preguntas de la repetición se nombran sin ${}.
        const rep = repeticionDe(this.ctx, n.pr);
        return `${this.rutaRepeticion(rep)}[${this.sinLlaves(x(n.c), rep)}]/${this.eleccion(n.pr)}`;
      }
      case "cuentaDonde": {
        const rep = elegido(n.rep) ? n.rep : null;
        return `count(${this.rutaRepeticion(rep)}[${this.sinLlaves(x(n.c), rep)}])`;
      }
      case "sumaDe": {
        const items = this.filas(n.items);
        return items ? `(${items.map(x).join(" + ")})` : HUECO;
      }
      case "mayorDe": case "menorDe": {
        const items = this.filas(n.items);
        return items ? `${n.k === "mayorDe" ? "max" : "min"}(${items.map(x).join(", ")})` : HUECO;
      }
      case "unirTextos": {
        const items = this.filas(n.items);
        return items ? `concat(${items.map(x).join(", ")})` : HUECO;
      }
      // Valores con la misma probabilidad: el número al azar (de 0 a 1) se reparte en tramos iguales, como el sorteo
      // del cálculo guiado.
      case "sorteo": {
        const items = this.filas(n.items);
        if (!items) return HUECO;
        const azar = x(n.a);
        const k = items.length;
        return items.slice(0, -1).reduceRight((resto, it, j) => `if(int(${azar} * ${k}) = ${j}, ${x(it)}, ${resto})`, x(items[k - 1]!));
      }
      case "promedioDe": {
        const items = this.filas(n.items);
        return items ? `((${items.map(x).join(" + ")}) div ${items.length})` : HUECO;
      }
      case "minutos": return `round((decimal-date-time(${x(n.b)}) - decimal-date-time(${x(n.a)})) * 1440, 0)`;
      case "edad": return `int((today() - date(${this.ref(n.pf)})) div 365.25)`;
      // "Unir" dentro de "unir" a la izquierda se escribe como un solo concat de varios textos (así lo lee el lector).
      case "unir": {
        const partes: string[] = [];
        let cur: Nodo = n;
        const derechos: (Nodo | null | undefined)[] = [];
        while (cur.k === "unir" && cur.a?.k === "unir") { derechos.unshift(cur.b); cur = cur.a; }
        partes.push(x(cur.a), x(cur.b), ...derechos.map(x));
        return `concat(${partes.join(", ")})`;
      }
      case "largo": return `string-length(${x(n.a)})`;
      // XLSForm cuenta desde 0 y el final no entra: "del 1 al 3" es substr(t, 0, 3).
      case "parte": {
        const desde = n.lo?.k === "num" && typeof n.lo.v === "number" && Number.isFinite(n.lo.v) ? String(n.lo.v - 1) : `${x(n.lo)} - 1`;
        return `substr(${x(n.a)}, ${desde}, ${x(n.hi)})`;
      }
      case "fechaHora": return `date-time(${x(n.a)})`;
      case "haceDias": return `today() - ${this.cifra(n.n)}`;
      case "contiene": return `contains(${x(n.a)}, ${x(n.b)})`;
      case "empiezaCon": return `starts-with(${x(n.a)}, ${x(n.b)})`;
      // Las vueltas de la repetición de la pregunta actual en las que se cumple la condición, como máximo N (C5).
      case "maxVueltas": {
        const rep = this.ctx.actual.repeticion;
        const antes = this.respEnFiltro;
        this.respEnFiltro = true;
        const filtro = this.sinLlaves(x(n.c), rep);
        this.respEnFiltro = antes;
        return `count(${this.rutaRepeticion(rep)}[${filtro}]) <= ${this.cifra(n.n)}`;
      }
      case "sumaDonde": case "mayorDonde": case "menorDonde": {
        const rep = repeticionDe(this.ctx, n.pr);
        const fn = n.k === "sumaDonde" ? "sum" : n.k === "mayorDonde" ? "max" : "min";
        return `${fn}(${this.rutaRepeticion(rep)}[${this.sinLlaves(x(n.c), rep)}]/${this.eleccion(n.pr)})`;
      }
      case "fechaHoraComo": return `format-date-time(${x(n.a)}, ${this.literal(n.ff)})`;
      // La respuesta aparece una sola vez entre todas las vueltas: la vuelta actual es la única que la tiene.
      case "unica": {
        const rep = this.ctx.actual.repeticion;
        return `count(${this.rutaRepeticion(rep)}[${this.eleccion(rep ? this.ctx.actual.nombre : null)} = current()]) = 1`;
      }
    }
  }

  /** Lo que equivale una respuesta, y la suma o el promedio con equivalencias. */
  private equivalencias(n: Nodo): string {
    const eq = Array.isArray(n.eq) ? n.eq : [];
    // Una fila sin categorías, o con una en blanco, es una pieza a medio armar: no se escribe y deja la escritura
    // incompleta.
    if (eq.some((e) => !elegidos(e.ops))) this.completa = false;
    const filas = eq.filter((e) => elegidos(e.ops));
    const valor = (p: string) =>
      filas.reduceRight((acc, e) => `if(${this.sel(p, e.ops)}, ${e.v}, ${acc})`, n.k === "equivale" && n.resto === "no" ? "''" : "0");
    const cuenta = (p: string) =>
      n.resto === "cero" ? `if(${this.ref(p)} != '', 1, 0)` : `if(${filas.map((e) => this.sel(p, e.ops)).join(" or ") || "false()"}, 1, 0)`;
    if (n.k === "equivale") return filas.length && elegido(n.p1) ? valor(n.p1) : this.falta();
    const ps = this.varios(n.ps);
    if (!ps || !filas.length) return this.falta();
    const suma = ps.map(valor).join(" + ");
    if (n.k === "sumaP") return ps.length > 1 ? `(${suma})` : suma;
    return `((${suma}) div (${ps.map(cuenta).join(" + ")}))`;
  }
}


/** Escribe un árbol. Sin pieza, texto vacío (no hay regla que guardar). */
export function aXlsform(n: Nodo | null, ctx: ContextoArmador): Escritura {
  if (!n) return { texto: "", completa: true };
  const e = new Escritor(ctx);
  const texto = e.x(n);
  return { texto, completa: e.completa };
}

/** Restricción con "Se exige solo cuando": `if(cuando, regla, true())`, como el prototipo. */
export function escribirRestriccion(r: Restriccion, ctx: ContextoArmador): Escritura {
  if (!r.cuando) return aXlsform(r.regla, ctx);
  const e = new Escritor(ctx);
  const texto = `if(${e.x(r.cuando)}, ${e.x(r.regla)}, true())`;
  return { texto, completa: e.completa };
}
