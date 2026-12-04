// =============================================================================
// piezas/modelo/escritura.ts — del árbol de piezas a la expresión XLSForm
// =============================================================================
// Port de `xls`, `reFmt` y `paren` del prototipo. Un hueco se escribe "…" y deja la escritura incompleta. Un selector
// sin elegir (pregunta, opción, repetición) cuenta como hueco: el prototipo no lo necesitaba porque sus piezas
// traían una pregunta de su proyecto de práctica.
// Las sumas y promedios se escriben entre paréntesis propios para que dentro de otra operación no cambien de
// significado (batería 46).
// =============================================================================

import type { ContextoArmador, Escritura, Nodo, ParteFormato, Restriccion } from "../tipos";
import { CLASES, FRAG_CORREO } from "./catalogo";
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
      return `${CLASES[p.cl].re}${cant}`;
    })
    .join("");
}

export const reDecimales = (n: number) => `^-?[0-9]+(\\.[0-9]{1,${n}})?$`;

class Escritor {
  completa = true;
  constructor(private readonly ctx: ContextoArmador) {}

  /** Raíz de la instancia para las rutas con filtro (columna name de settings; "data" por defecto). */
  private raiz(): string { return this.ctx.raiz?.trim() || "data"; }

  /** Dentro del filtro, solo las preguntas de esa repetición van sin ${}: un nombre suelto se busca dentro de la vuelta. */
  private sinLlaves(s: string, rep: string | null): string {
    return s.replace(/\$\{([A-Za-z0-9_.-]+)\}/g, (todo, nombre: string) => (rep && repeticionDe(this.ctx, nombre) === rep ? nombre : todo));
  }

  private falta(): string {
    this.completa = false;
    return HUECO;
  }

  private ref(nombre: string | null | undefined): string {
    return nombre ? `\${${nombre}}` : this.falta();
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
      case "resp": return n.propia ? this.ref(n.propia) : ".";
      case "preg": return this.ref(n.id);
      case "num": return typeof n.v === "number" && Number.isFinite(n.v) ? String(n.v) : this.falta();
      case "txt": return literalXls(String(n.v ?? ""));
      case "hoy": return "today()";
      case "anio": return "format-date(today(), '%Y')";
      case "entre": return `${x(n.a)} >= ${x(n.lo)} and ${x(n.a)} <= ${x(n.hi)}`;
      case "cmp": return `${x(n.a)} ${n.op ?? this.falta()} ${x(n.b)}`;
      case "llena": return `string-length(${x(n.a)}) > 0`;
      case "formato": {
        if (!n.partes?.length) return this.falta();
        return `regex(${x(n.a)}, ${literalXls(`^${reFormato(n.partes)}$`)})`;
      }
      case "y": return (n.items ?? []).map((i) => this.paren(i)).join(" and ");
      case "o": return (n.items ?? []).map((i) => this.paren(i)).join(" or ");
      case "no": return `not(${x(n.x)})`;
      case "sola": {
        if (!n.ops?.length) return this.falta();
        const sel = n.ops.map((o) => `selected(., ${literalXls(o)})`);
        const marcadas = sel.length > 1 ? `(${sel.join(" or ")})` : sel[0];
        return n.cuentaAntes ? `not(count-selected(.) > 1 and ${marcadas})` : `not(${marcadas} and count-selected(.) > 1)`;
      }
      case "exacto": return `count-selected(.) = ${n.n}`;
      case "max": return `count-selected(.) <= ${n.n}`;
      case "min": return `count-selected(.) >= ${n.n}`;
      case "distinta": {
        const yo = n.propia ? this.ref(n.propia) : ".";
        return n.ps?.length ? n.ps.map((p) => `${yo} != ${this.ref(p)}`).join(" and ") : this.falta();
      }
      case "sumaIgual": return n.ps?.length ? `. = ${n.ps.map((p) => this.ref(p)).join(" + ")}` : this.falta();
      case "marcada": return `selected(${this.ref(n.pm)}, ${n.opm ? literalXls(n.opm) : this.falta()})`;
      case "si": {
        const casos = n.casos ?? [];
        if (!casos.length) return this.falta();
        return casos.reduceRight((acc, c) => `if(${x(c.c)}, ${x(c.v)}, ${acc})`, x(n.sino));
      }
      case "arit": return `(${x(n.a)} ${n.aop ?? this.falta()} ${x(n.b)})`;
      case "redondear": return `round(${x(n.a)}, ${n.n ?? 0})`;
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
      case "fechaComo": return `format-date(${x(n.a)}, ${n.ff ? literalXls(n.ff) : this.falta()})`;
      case "uuid": return "uuid()";
      case "tabla": {
        const t = (s: string | undefined) => (s ? literalXls(s) : this.falta());
        return `pulldata(${t(n.tabla)}, ${t(n.col)}, ${t(n.clave)}, ${x(n.a)})`;
      }
      case "esOpcion": {
        if (!n.p1 || !n.ops?.length) return this.falta();
        return `(${this.sel(n.p1, n.ops)})`;
      }
      case "contarEn": {
        if (!n.ps?.length || !n.ops?.length) return this.falta();
        return n.ps.map((p) => `if(${this.sel(p, n.ops ?? [])}, 1, 0)`).join(" + ");
      }
      case "promedio": case "sumaP": case "equivale": return this.equivalencias(n);
      case "esEntero": return `int(${x(n.a)}) = ${x(n.a)}`;
      case "decimales": return `regex(${x(n.a)}, ${literalXls(reDecimales(n.n ?? 0))})`;
      case "incluye": return `selected(., ${n.opcion ? literalXls(n.opcion) : this.falta()})`;
      case "contar": return `count-selected(${this.ref(n.pm)})`;
      case "opcionN": return `selected-at(${this.ref(n.pm)}, ${x(n.lugar)} - 1)`;
      case "textoOp": return `jr:choice-name(${this.ref(n.pc)}, ${n.pm ? literalXls(`\${${n.pm}}`) : this.falta()})`;
      case "vuelta": return "position(..)";
      case "sumaV": return `sum(${this.ref(n.pr)})`;
      case "cuantasV": return `count(${this.ref(n.rep)})`;
      case "donde": {
        // Dentro del filtro de la ruta, las preguntas de la repetición se nombran sin ${}.
        const rep = repeticionDe(this.ctx, n.pr);
        return `/${this.raiz()}/${rep ?? this.falta()}[${this.sinLlaves(x(n.c), rep)}]/${n.pr ?? this.falta()}`;
      }
      case "cuentaDonde": return `count(/${this.raiz()}/${n.rep ?? this.falta()}[${this.sinLlaves(x(n.c), n.rep ?? null)}])`;
      case "sumaDe": return `(${(n.items ?? []).map(x).join(" + ")})`;
      case "promedioDe": return `((${(n.items ?? []).map(x).join(" + ")}) div ${(n.items ?? []).length})`;
      case "minutos": return `round((decimal-date-time(${x(n.b)}) - decimal-date-time(${x(n.a)})) * 1440, 0)`;
      case "edad": return `int((today() - date(${this.ref(n.pf)})) div 365.25)`;
      case "unir": return `concat(${x(n.a)}, ${x(n.b)})`;
      case "largo": return `string-length(${x(n.a)})`;
    }
  }

  /** Lo que equivale una respuesta, y la suma o el promedio con equivalencias. */
  private equivalencias(n: Nodo): string {
    const eq = n.eq ?? [];
    // Una fila sin categorías es una pieza a medio armar: no se escribe y deja la escritura incompleta.
    if (eq.some((e) => !e.ops.length)) this.completa = false;
    const filas = eq.filter((e) => e.ops.length);
    const valor = (p: string) =>
      filas.reduceRight((acc, e) => `if(${this.sel(p, e.ops)}, ${e.v}, ${acc})`, n.k === "equivale" && n.resto === "no" ? "''" : "0");
    const cuenta = (p: string) =>
      n.resto === "cero" ? `if(${this.ref(p)} != '', 1, 0)` : `if(${filas.map((e) => this.sel(p, e.ops)).join(" or ") || "false()"}, 1, 0)`;
    if (n.k === "equivale") return filas.length && n.p1 ? valor(n.p1) : this.falta();
    const ps = n.ps ?? [];
    if (!ps.length || !filas.length) return this.falta();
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
