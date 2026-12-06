// Repeticiones en "Probar formulario" (manual de procedimientos, 2026-12-02). Una repetición se recorre instancia por
// instancia, como en el teléfono: cuántas veces lo dice su `repeat_count` (o, sin él, el analista agrega otra). La
// respuesta a una pregunta de la repetición se guarda por instancia (`nombre#k`), y las funciones que miran a la
// repetición (`position(..)`, `count`, `sum`, `max`, `min`, `indexed-repeat`) o a la etiqueta de una opción (`jr:choice-name`) se
// resuelven antes de evaluar, igual que `random()` en calculosPrueba.

import type { Expr } from "../../logic/ast";
import { evaluateExpr, UnsupportedExpressionError, type SimAnswers } from "../../logic/evaluate";
import { parseExpressionLectura } from "../../logic/parse";
import type { BuilderNode, BuilderStructure } from "../../types";

/** Tope de instancias en una prueba: un `repeat_count` que se dispara no cuelga la vista. */
export const MAX_INSTANCIAS = 30;


export type Repeticion = {
  /** Id de la sección de la repetición. */
  id: string;
  nombre: string;
  repeatCount: string;
  /** Nombres de las filas que viven dentro (preguntas, notas y cálculos, también en sus subsecciones). */
  hijos: Set<string>;
};

export const claveInstancia = (nombre: string, k: number) => `${nombre}#${k}`;

/** La repetición más cercana que contiene una sección, o null. */
export function repeticionDeSeccion(structure: Pick<BuilderStructure, "sections">, seccionId: string): string | null {
  let id: string | null = seccionId;
  while (id) {
    const meta = structure.sections.get(id);
    if (!meta) return null;
    if (meta.kind === "repeat") return meta.id;
    id = meta.parentId;
  }
  return null;
}

export function repeticionesDe(structure: Pick<BuilderStructure, "sections" | "outline" | "byRow"> | null): Map<string, Repeticion> {
  const out = new Map<string, Repeticion>();
  if (!structure) return out;
  structure.sections.forEach((meta) => {
    if (meta.kind !== "repeat") return;
    const fila = meta.rowIndex != null ? structure.byRow.get(meta.rowIndex) : undefined;
    out.set(meta.id, { id: meta.id, nombre: meta.name, repeatCount: fila?.repeat_count ?? "", hijos: new Set() });
  });
  structure.outline.forEach((n) => {
    const rep = n.name ? repeticionDeSeccion(structure, n.sectionId) : null;
    if (rep && n.kind !== "section") out.get(rep)?.hijos.add(n.name);
  });
  return out;
}

/** Lo que necesitan las funciones de repetición y `jr:choice-name` para resolverse. */
export type EntornoPrueba = {
  repeticiones: ReadonlyMap<string, Repeticion>;
  /** Instancias de cada repetición, por nombre de la repetición. */
  instancias: ReadonlyMap<string, number>;
  /** Respuestas y cálculos por instancia (`nombre#k`), además de los de fuera de la repetición. */
  valores: Readonly<Record<string, SimAnswers[string]>>;
  /** Instancia en la que se evalúa, si es dentro de una repetición. */
  posicion?: number;
  /** Etiqueta de una opción en la lista de la pregunta `pregunta`. */
  etiquetaDeOpcion: (pregunta: string, valor: string) => string | undefined;
};

function repeticionDeHijo(entorno: EntornoPrueba, nombre: string): Repeticion | undefined {
  for (const r of entorno.repeticiones.values()) if (r.hijos.has(nombre)) return r;
  return undefined;
}

function repeticionPorNombre(entorno: EntornoPrueba, nombre: string): Repeticion | undefined {
  for (const r of entorno.repeticiones.values()) if (r.nombre === nombre) return r;
  return undefined;
}

const literal = (value: string | number | boolean): Expr => ({ kind: "literal", value });

const textoLiteral = (e: Expr | undefined): string | null => (e?.kind === "literal" ? String(e.value) : null);

type RutaConFiltro = Extract<Expr, { kind: "call" }>;

/** `call "@ruta"` con prefijo, filtro y sufijo (ver logic/parse.ts). */
function esRutaConFiltro(e: Expr): e is RutaConFiltro {
  return e.kind === "call" && e.name === "@ruta" && e.args.length === 3 && textoLiteral(e.args[0]) !== null;
}

/** Dentro del filtro de una ruta las preguntas van sin `${}` y se leen como `@campo`: aquí vuelven a ser referencias. */
function camposComoReferencias(e: Expr): Expr {
  switch (e.kind) {
    case "call":
      if (e.name === "@campo" && textoLiteral(e.args[0]) !== null) return { kind: "ref", name: textoLiteral(e.args[0])! };
      return { ...e, args: e.args.map(camposComoReferencias) };
    case "compare": return { ...e, left: camposComoReferencias(e.left), right: camposComoReferencias(e.right) };
    case "logical": return { ...e, operands: e.operands.map(camposComoReferencias) };
    case "not": return { ...e, operand: camposComoReferencias(e.operand) };
    default: return e;
  }
}

/**
 * Las instancias de la repetición de la ruta (el último tramo del prefijo: `/data/Part1/miembros`) en las que se
 * cumple su filtro, evaluado con las respuestas de cada instancia. null si la repetición no existe; un filtro que no se
 * sabe evaluar deja que el evaluador lo rechace.
 */
function instanciasQueCumplen(ruta: RutaConFiltro, entorno: EntornoPrueba): number[] | null {
  const nombre = textoLiteral(ruta.args[0])!.split("/").filter(Boolean).pop() ?? "";
  const rep = repeticionPorNombre(entorno, nombre);
  if (!rep) return null;
  const filtro = camposComoReferencias(ruta.args[1]!);
  const out: number[] = [];
  for (let k = 1; k <= (entorno.instancias.get(rep.nombre) ?? 0); k += 1) {
    const vista = vistaDeInstancia(entorno.valores, rep, k);
    const cond = resolverFunciones(filtro, { ...entorno, posicion: k }, vista);
    const v = evaluateExpr(cond, vista);
    if (v === true || (typeof v === "number" && v !== 0) || (typeof v === "string" && v !== "")) out.push(k);
  }
  return out;
}

/**
 * Reemplaza por su valor las funciones que el evaluador no puede resolver solo. Lo que no se sabe resolver queda como
 * estaba y el evaluador lo rechaza (el simulador lo marca como lógica avanzada, sin inventar un valor).
 */
export function resolverFunciones(expr: Expr, entorno: EntornoPrueba, respuestas: SimAnswers): Expr {
  const r = (e: Expr) => resolverFunciones(e, entorno, respuestas);
  switch (expr.kind) {
    case "call": {
      const args = expr.args.map(r);
      const fn = expr.name.toLowerCase();
      const ref = (i: number) => (args[i]?.kind === "ref" ? (args[i] as { name: string }).name : null);
      if (fn === "position" && args.length === 1 && args[0]?.kind === "call" && args[0].name === "@padre" && entorno.posicion != null) {
        return literal(entorno.posicion);
      }
      if (fn === "count" && args.length === 1 && ref(0)) {
        const rep = repeticionPorNombre(entorno, ref(0)!);
        if (rep) return literal(entorno.instancias.get(rep.nombre) ?? 0);
      }
      // `count(/data/.../miembros[edad >= 18])`: las instancias que cumplen el filtro.
      const ruta = expr.args[0];
      if (fn === "count" && args.length === 1 && ruta && esRutaConFiltro(ruta) && textoLiteral(ruta.args[2]) === "") {
        const filtradas = instanciasQueCumplen(ruta, entorno);
        if (filtradas) return literal(filtradas.length);
      }
      // `/data/.../miembros[cond]/campo`: el campo en la primera instancia que cumple, como XPath con un conjunto.
      if (fn === "@ruta" && esRutaConFiltro(expr) && /^\/[A-Za-z_][\w.-]*$/.test(textoLiteral(args[2]) ?? "")) {
        const filtradas = instanciasQueCumplen(expr, entorno);
        const campo = textoLiteral(args[2])!.slice(1);
        if (filtradas) {
          const v = filtradas.length ? entorno.valores[claveInstancia(campo, filtradas[0]!)] : "";
          return literal(Array.isArray(v) ? v.join(" ") : v == null ? "" : String(v));
        }
      }
      if (fn === "sum" && args.length === 1 && ref(0)) {
        const rep = repeticionDeHijo(entorno, ref(0)!);
        if (rep) {
          let total = 0;
          for (let k = 1; k <= (entorno.instancias.get(rep.nombre) ?? 0); k += 1) {
            const n = Number(entorno.valores[claveInstancia(ref(0)!, k)]);
            if (Number.isFinite(n)) total += n;
          }
          return literal(total);
        }
      }
      if (fn === "join" && args.length === 2 && args[0]?.kind === "literal" && ref(1)) {
        // Las respuestas de todas las instancias, en orden y con el separador (las vacías también, como en ODK).
        const rep = repeticionDeHijo(entorno, ref(1)!);
        if (rep) {
          const partes: string[] = [];
          for (let k = 1; k <= (entorno.instancias.get(rep.nombre) ?? 0); k += 1) {
            const v = entorno.valores[claveInstancia(ref(1)!, k)];
            partes.push(Array.isArray(v) ? v.join(" ") : v == null ? "" : String(v));
          }
          return literal(partes.join(String(args[0].value)));
        }
      }
      if ((fn === "max" || fn === "min") && args.length === 1 && ref(0)) {
        // El mayor o el menor de una pregunta en todas las instancias; vacío si ninguna tiene número.
        const rep = repeticionDeHijo(entorno, ref(0)!);
        if (rep) {
          const numeros: number[] = [];
          for (let k = 1; k <= (entorno.instancias.get(rep.nombre) ?? 0); k += 1) {
            const v = entorno.valores[claveInstancia(ref(0)!, k)];
            const n = v === "" || v == null ? NaN : Number(v);
            if (Number.isFinite(n)) numeros.push(n);
          }
          return literal(numeros.length ? (fn === "max" ? Math.max(...numeros) : Math.min(...numeros)) : "");
        }
      }
      if (fn === "indexed-repeat" && args.length === 3 && ref(0)) {
        const k = Number(evaluateExpr(args[2]!, respuestas));
        if (Number.isInteger(k)) {
          const v = entorno.valores[claveInstancia(ref(0)!, k)];
          return literal(Array.isArray(v) ? v.join(" ") : v == null ? "" : String(v));
        }
      }
      if (fn === "jr:choice-name" && args.length === 2 && args[1]?.kind === "literal") {
        const pregunta = String(args[1].value).replace(/^\$\{(.+)\}$/, "$1").trim();
        const valor = String(evaluateExpr(args[0]!, respuestas)).trim();
        if (!valor) return literal("");
        const etiqueta = entorno.etiquetaDeOpcion(pregunta, valor);
        if (etiqueta !== undefined) return literal(etiqueta);
      }
      return { ...expr, args };
    }
    case "compare":
      return { ...expr, left: r(expr.left), right: r(expr.right) };
    case "logical":
      return { ...expr, operands: expr.operands.map(r) };
    case "not":
      return { ...expr, operand: r(expr.operand) };
    default:
      return expr;
  }
}

/** Las respuestas vistas desde la instancia k: cada pregunta de la repetición con su valor en esa instancia. */
export function vistaDeInstancia(valores: Readonly<Record<string, SimAnswers[string]>>, rep: Repeticion, k: number): SimAnswers {
  const out: SimAnswers = { ...valores };
  rep.hijos.forEach((nombre) => { out[nombre] = valores[claveInstancia(nombre, k)]; });
  return out;
}

/**
 * Cuántas instancias tiene la repetición: su `repeat_count` evaluado, o las que agregó el analista si no lo tiene.
 * Un `repeat_count` que no se sabe evaluar o aún vale vacío deja una instancia, para poder probar su contenido.
 */
export function instanciasDe(rep: Repeticion, contexto: SimAnswers, entorno: EntornoPrueba, agregadas: number): number {
  const raw = rep.repeatCount.trim();
  if (!raw) return Math.min(Math.max(agregadas, 1), MAX_INSTANCIAS);
  const ast = parseExpressionLectura(raw);
  if (!ast || ast.kind === "raw") return 1;
  try {
    const n = Number(evaluateExpr(resolverFunciones(ast, entorno, contexto), contexto));
    return Number.isFinite(n) ? Math.min(Math.max(Math.trunc(n), 0), MAX_INSTANCIAS) : 1;
  } catch (e) {
    if (e instanceof UnsupportedExpressionError) return 1;
    throw e;
  }
}

/** ¿La repetición tiene `repeat_count`? Sin él, la prueba ofrece agregar y quitar instancias. */
export const tieneConteoFijo = (rep: Repeticion) => rep.repeatCount.trim() !== "";

export type ContextoPrueba = {
  /** Respuestas y cálculos fuera de las repeticiones, más los de cada instancia como `nombre#k`. */
  valores: Record<string, SimAnswers[string]>;
  instancias: Map<string, number>;
  repeticiones: Map<string, Repeticion>;
  /** Para evaluar una condición o un cálculo en una instancia (o fuera de toda repetición, sin posición). */
  preparar: (posicion?: number) => (expr: Expr, contexto: SimAnswers) => Expr;
};

/**
 * Todo lo que leen las condiciones de la prueba. Primero los cálculos de fuera de las repeticiones, luego cuántas
 * instancias tiene cada repetición, luego los cálculos de cada instancia y, al final, otra vez los de fuera, que pueden
 * sumar o citar a las instancias.
 */
export function contextoDePrueba(
  structure: Pick<BuilderStructure, "sections" | "outline" | "byRow"> | null,
  respuestas: SimAnswers,
  semilla: number,
  etiquetaDeOpcion: EntornoPrueba["etiquetaDeOpcion"],
  agregadas: Readonly<Record<string, number>>,
  calcular: (nodos: readonly BuilderNode[], respuestas: SimAnswers, semilla: number, preparar?: (e: Expr, c: SimAnswers) => Expr, instancia?: number) => Record<string, string>,
): ContextoPrueba {
  const repeticiones = repeticionesDe(structure);
  const outline = structure?.outline ?? [];
  const dentro = new Set<string>();
  repeticiones.forEach((r) => r.hijos.forEach((h) => dentro.add(h)));
  const fuera = outline.filter((n) => !dentro.has(n.name));
  const instancias = new Map<string, number>();
  const valores: Record<string, SimAnswers[string]> = { ...respuestas };
  const entorno = (posicion?: number): EntornoPrueba => ({ repeticiones, instancias, valores, posicion, etiquetaDeOpcion });
  const preparar = (posicion?: number) => (expr: Expr, contexto: SimAnswers) => resolverFunciones(expr, entorno(posicion), contexto);

  Object.assign(valores, calcular(fuera, respuestas, semilla, preparar()));
  // Un `repeat_count` puede depender de un cálculo que cuenta las instancias de otra repetición que cumplen algo
  // (`count(/data/miembros[edad >= 18])`): ese cálculo solo vale después de conocer las instancias de la otra. Se
  // repite hasta que el número de instancias no cambia. Una cadena de dependencias no es más larga que el número de
  // repeticiones, así que ese número de rondas, más una, alcanza para que se estabilice.
  for (let ronda = 0; ronda <= repeticiones.size; ronda += 1) {
    const antes = new Map(instancias);
    repeticiones.forEach((rep) => {
      instancias.set(rep.nombre, instanciasDe(rep, valores, entorno(), agregadas[rep.id] ?? 1));
    });
    repeticiones.forEach((rep) => {
      const nodos = outline.filter((n) => rep.hijos.has(n.name));
      for (let k = 1; k <= (instancias.get(rep.nombre) ?? 0); k += 1) {
        const calculados = calcular(nodos, vistaDeInstancia(valores, rep, k), semilla, preparar(k), k);
        Object.entries(calculados).forEach(([nombre, v]) => {
          if (rep.hijos.has(nombre)) valores[claveInstancia(nombre, k)] = v;
        });
      }
    });
    if (repeticiones.size) Object.assign(valores, calcular(fuera, valores, semilla, preparar()));
    if (antes.size === instancias.size && [...instancias].every(([n, v]) => antes.get(n) === v)) break;
  }
  return { valores, instancias, repeticiones, preparar };
}

/** La instancia que se está mirando en una repetición (entre 1 y las que tiene). */
export function instanciaActiva(ctx: Pick<ContextoPrueba, "instancias">, rep: Repeticion, activas: Readonly<Record<string, number>>): number {
  const n = ctx.instancias.get(rep.nombre) ?? 0;
  return Math.min(Math.max(activas[rep.id] ?? 1, 1), Math.max(n, 1));
}

/** Lo que leen las condiciones con cada repetición en su instancia activa. */
export function vistaActiva(ctx: ContextoPrueba, activas: Readonly<Record<string, number>>): SimAnswers {
  let out: SimAnswers = ctx.valores;
  ctx.repeticiones.forEach((rep) => {
    if (!ctx.instancias.get(rep.nombre)) return;
    out = vistaDeInstancia(out, rep, instanciaActiva(ctx, rep, activas));
  });
  return out;
}
