// Repeticiones en "Probar formulario" (manual de procedimientos, 2026-12-02). Una repetición se recorre instancia por
// instancia, como en el teléfono: cuántas veces lo dice su `repeat_count` (o, sin él, el analista agrega otra). La
// respuesta a una pregunta de la repetición se guarda por instancia (`nombre#k`), y las funciones que miran a la
// repetición (`position(..)`, `count`, `sum`, `max`, `min`, `indexed-repeat`) o a la etiqueta de una opción (`jr:choice-name`) se
// resuelven antes de evaluar, igual que `random()` en calculosPrueba.
//
// Repeticiones anidadas (C8, 2026-12-06): una instancia se nombra por su ruta, la vuelta de cada repetición desde la
// de afuera separada por punto (`2.3` es la tercera vuelta de adentro en la segunda de afuera). En una repetición de
// primer nivel la ruta es el número de la vuelta, así que `nombre#k` no cambia. Cuántas vueltas tiene una repetición
// de adentro se guarda por vuelta de la de afuera (`nombre@2`), y las funciones que miran a una repetición cuentan,
// desde dentro de una vuelta de afuera, solo las vueltas de adentro de esa vuelta, como hace XPath con rutas relativas.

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
  /** Nombres de las filas que viven dentro (preguntas, notas y cálculos, también en sus subsecciones, salvo las de
   *  una repetición de adentro, que son de esa). */
  hijos: Set<string>;
  /** Id de la repetición que la contiene, o null. */
  padre: string | null;
};

/** Clave de una respuesta o un cálculo en una instancia: `nombre#2` o, anidada, `nombre#2.3`. */
export const claveInstancia = (nombre: string, ruta: number | string) => `${nombre}#${ruta}`;
/** Ruta de la vuelta k de una repetición dentro de la instancia `exterior` de la que la contiene ("" si no hay). */
export const rutaHija = (exterior: string, k: number) => (exterior ? `${exterior}.${k}` : String(k));
/** Clave de cuántas vueltas tiene una repetición en la instancia `exterior` (y de la vuelta que se mira, la que se
 *  agregó a mano): el nombre o el id solos en una de primer nivel. */
export const claveConteo = (nombre: string, exterior: string) => (exterior ? `${nombre}@${exterior}` : nombre);
/** Número de la vuelta en su repetición: el último tramo de la ruta. */
export const vueltaDeRuta = (ruta: string) => Number(ruta.split(".").pop());
const exteriorDeRuta = (ruta: string) => (ruta.includes(".") ? ruta.slice(0, ruta.lastIndexOf(".")) : "");

/** La repetición y las que la contienen, de la de más afuera a ella. */
export function cadenaDe(repeticiones: ReadonlyMap<string, Repeticion>, rep: Repeticion): Repeticion[] {
  const out: Repeticion[] = [];
  let r: Repeticion | undefined = rep;
  while (r && out.length < 50) {
    out.unshift(r);
    r = r.padre ? repeticiones.get(r.padre) : undefined;
  }
  return out;
}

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
    const padre = meta.parentId ? repeticionDeSeccion(structure, meta.parentId) : null;
    out.set(meta.id, { id: meta.id, nombre: meta.name, repeatCount: fila?.repeat_count ?? "", hijos: new Set(), padre });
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
  /** Vueltas de cada repetición, por `claveConteo(nombre, exterior)`. */
  instancias: ReadonlyMap<string, number>;
  /** Respuestas y cálculos por instancia (`nombre#ruta`), además de los de fuera de la repetición. */
  valores: Readonly<Record<string, SimAnswers[string]>>;
  /** Repetición (id) e instancia (ruta) en las que se evalúa, si es dentro de una repetición. */
  rep?: string;
  ruta?: string;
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

/** Todas las instancias de una repetición, en orden (las de adentro, en cada vuelta de la de afuera). */
export function rutasDe(ctx: Pick<EntornoPrueba, "instancias" | "repeticiones">, rep: Repeticion): string[] {
  const padre = rep.padre ? ctx.repeticiones.get(rep.padre) : undefined;
  const exteriores = padre ? rutasDe(ctx, padre) : [""];
  const out: string[] = [];
  for (const ext of exteriores) {
    const n = ctx.instancias.get(claveConteo(rep.nombre, ext)) ?? 0;
    for (let k = 1; k <= n; k += 1) out.push(rutaHija(ext, k));
  }
  return out;
}

/** Las instancias de una repetición que se ven desde donde se evalúa: dentro de una vuelta de una repetición que la
 *  contiene, solo las de esa vuelta; fuera, todas. */
function rutasEnAmbito(entorno: EntornoPrueba, rep: Repeticion): string[] {
  const todas = rutasDe(entorno, rep);
  const actual = entorno.rep ? entorno.repeticiones.get(entorno.rep) : undefined;
  if (!actual || !entorno.ruta) return todas;
  const ambito = cadenaDe(entorno.repeticiones, actual);
  const ancestros = cadenaDe(entorno.repeticiones, rep).slice(0, -1);
  let comunes = 0;
  while (comunes < ancestros.length && comunes < ambito.length && ancestros[comunes]!.id === ambito[comunes]!.id) comunes += 1;
  if (!comunes) return todas;
  const prefijo = entorno.ruta.split(".").slice(0, comunes).join(".");
  return todas.filter((r) => r.startsWith(`${prefijo}.`));
}

/** Las respuestas vistas desde una instancia: la repetición y las que la contienen, cada una en su vuelta de la ruta. */
export function vistaDeRuta(
  valores: Readonly<Record<string, SimAnswers[string]>>,
  repeticiones: ReadonlyMap<string, Repeticion>,
  rep: Repeticion,
  ruta: string,
): SimAnswers {
  const tramos = ruta.split(".");
  let out: SimAnswers = { ...valores };
  cadenaDe(repeticiones, rep).forEach((r, i) => {
    if (i < tramos.length) out = vistaDeInstancia(out, r, tramos.slice(0, i + 1).join("."));
  });
  return out;
}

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
function instanciasQueCumplen(ruta: RutaConFiltro, entorno: EntornoPrueba): string[] | null {
  const nombre = textoLiteral(ruta.args[0])!.split("/").filter(Boolean).pop() ?? "";
  const rep = repeticionPorNombre(entorno, nombre);
  if (!rep) return null;
  const filtro = camposComoReferencias(ruta.args[1]!);
  const out: string[] = [];
  for (const r of rutasEnAmbito(entorno, rep)) {
    const vista = vistaDeRuta(entorno.valores, entorno.repeticiones, rep, r);
    const cond = resolverFunciones(filtro, { ...entorno, rep: rep.id, ruta: r }, vista);
    const v = evaluateExpr(cond, vista);
    if (v === true || (typeof v === "number" && v !== 0) || (typeof v === "string" && v !== "")) out.push(r);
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
      if (fn === "position" && args.length === 1 && args[0]?.kind === "call" && args[0].name === "@padre" && entorno.ruta) {
        return literal(vueltaDeRuta(entorno.ruta));
      }
      if (fn === "count" && args.length === 1 && ref(0)) {
        const rep = repeticionPorNombre(entorno, ref(0)!);
        if (rep) return literal(rutasEnAmbito(entorno, rep).length);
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
      // `sum(/data/.../miembros[cond]/campo)`, y con max o min: el campo en las instancias que cumplen el filtro (C7).
      if ((fn === "sum" || fn === "max" || fn === "min") && args.length === 1 && ruta && esRutaConFiltro(ruta)
        && /^\/[A-Za-z_][\w.-]*$/.test(textoLiteral(ruta.args[2]) ?? "")) {
        const filtradas = instanciasQueCumplen(ruta, entorno);
        const campo = textoLiteral(ruta.args[2])!.slice(1);
        if (filtradas) {
          const numeros = filtradas
            .map((k) => entorno.valores[claveInstancia(campo, k)])
            .map((v) => (v === "" || v == null ? NaN : Number(v)))
            .filter(Number.isFinite);
          if (fn === "sum") return literal(numeros.reduce((a, b) => a + b, 0));
          return literal(numeros.length ? (fn === "max" ? Math.max(...numeros) : Math.min(...numeros)) : "");
        }
      }
      if (fn === "sum" && args.length === 1 && ref(0)) {
        const rep = repeticionDeHijo(entorno, ref(0)!);
        if (rep) {
          let total = 0;
          for (const k of rutasEnAmbito(entorno, rep)) {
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
          for (const k of rutasEnAmbito(entorno, rep)) {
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
          for (const k of rutasEnAmbito(entorno, rep)) {
            const v = entorno.valores[claveInstancia(ref(0)!, k)];
            const n = v === "" || v == null ? NaN : Number(v);
            if (Number.isFinite(n)) numeros.push(n);
          }
          return literal(numeros.length ? (fn === "max" ? Math.max(...numeros) : Math.min(...numeros)) : "");
        }
      }
      if (fn === "indexed-repeat" && args.length === 3 && ref(0)) {
        const k = Number(evaluateExpr(args[2]!, respuestas));
        const rep = repeticionDeHijo(entorno, ref(0)!);
        if (Number.isInteger(k)) {
          // La k-ésima vuelta entre las que se ven desde aquí (en primer nivel, la k-ésima de la repetición).
          const ruta = rep ? rutasEnAmbito(entorno, rep)[k - 1] : undefined;
          const v = ruta ? entorno.valores[claveInstancia(ref(0)!, ruta)] : rep ? "" : entorno.valores[claveInstancia(ref(0)!, k)];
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
export function vistaDeInstancia(valores: Readonly<Record<string, SimAnswers[string]>>, rep: Repeticion, k: number | string): SimAnswers {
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
  /** Respuestas y cálculos fuera de las repeticiones, más los de cada instancia como `nombre#ruta`. */
  valores: Record<string, SimAnswers[string]>;
  /** Vueltas de cada repetición, por `claveConteo(nombre, exterior)`. */
  instancias: Map<string, number>;
  repeticiones: Map<string, Repeticion>;
  /** Para evaluar una condición o un cálculo en una instancia de una repetición (o fuera de toda repetición). */
  preparar: (rep?: string, ruta?: string) => (expr: Expr, contexto: SimAnswers) => Expr;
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
  calcular: (nodos: readonly BuilderNode[], respuestas: SimAnswers, semilla: number, preparar?: (e: Expr, c: SimAnswers) => Expr, instancia?: number | string) => Record<string, string>,
): ContextoPrueba {
  const repeticiones = repeticionesDe(structure);
  const outline = structure?.outline ?? [];
  const dentro = new Set<string>();
  repeticiones.forEach((r) => r.hijos.forEach((h) => dentro.add(h)));
  const fuera = outline.filter((n) => !dentro.has(n.name));
  const instancias = new Map<string, number>();
  const valores: Record<string, SimAnswers[string]> = { ...respuestas };
  const entorno = (rep?: string, ruta?: string): EntornoPrueba => ({ repeticiones, instancias, valores, rep, ruta, etiquetaDeOpcion });
  const preparar = (rep?: string, ruta?: string) => (expr: Expr, contexto: SimAnswers) => resolverFunciones(expr, entorno(rep, ruta), contexto);
  // Las de afuera primero: cuántas vueltas tiene una de adentro se sabe en cada vuelta de la de afuera.
  const orden = [...repeticiones.values()].sort((a, b) => cadenaDe(repeticiones, a).length - cadenaDe(repeticiones, b).length);

  Object.assign(valores, calcular(fuera, respuestas, semilla, preparar()));
  // Un `repeat_count` puede depender de un cálculo que cuenta las instancias de otra repetición que cumplen algo
  // (`count(/data/miembros[edad >= 18])`): ese cálculo solo vale después de conocer las instancias de la otra. Se
  // repite hasta que el número de instancias no cambia. Una cadena de dependencias no es más larga que el número de
  // repeticiones, así que ese número de rondas, más una, alcanza para que se estabilice.
  for (let ronda = 0; ronda <= repeticiones.size; ronda += 1) {
    const antes = new Map(instancias);
    orden.forEach((rep) => {
      const padre = rep.padre ? repeticiones.get(rep.padre) : undefined;
      for (const ext of padre ? rutasDe({ instancias, repeticiones }, padre) : [""]) {
        const vista = padre ? vistaDeRuta(valores, repeticiones, padre, ext) : valores;
        const n = instanciasDe(rep, vista, entorno(padre?.id, ext || undefined), agregadas[claveConteo(rep.id, ext)] ?? 1);
        instancias.set(claveConteo(rep.nombre, ext), n);
      }
    });
    orden.forEach((rep) => {
      const nodos = outline.filter((n) => rep.hijos.has(n.name));
      for (const ruta of rutasDe({ instancias, repeticiones }, rep)) {
        const calculados = calcular(nodos, vistaDeRuta(valores, repeticiones, rep, ruta), semilla, preparar(rep.id, ruta), ruta);
        Object.entries(calculados).forEach(([nombre, v]) => {
          if (rep.hijos.has(nombre)) valores[claveInstancia(nombre, ruta)] = v;
        });
      }
    });
    if (repeticiones.size) Object.assign(valores, calcular(fuera, valores, semilla, preparar()));
    if (antes.size === instancias.size && [...instancias].every(([n, v]) => antes.get(n) === v)) break;
  }
  return { valores, instancias, repeticiones, preparar };
}

type CtxInstancias = Pick<ContextoPrueba, "instancias" | "repeticiones">;

/** Ruta de la instancia que se está mirando: en cada nivel, la vuelta activa (entre 1 y las que tiene). La vuelta
 *  activa de una repetición de adentro se recuerda por vuelta de la de afuera (`activas[claveConteo(id, exterior)]`). */
export function rutaActiva(ctx: CtxInstancias, rep: Repeticion, activas: Readonly<Record<string, number>>): string {
  let ruta = "";
  for (const r of cadenaDe(ctx.repeticiones, rep)) {
    const n = ctx.instancias.get(claveConteo(r.nombre, ruta)) ?? 0;
    ruta = rutaHija(ruta, Math.min(Math.max(activas[claveConteo(r.id, ruta)] ?? 1, 1), Math.max(n, 1)));
  }
  return ruta;
}

/** La instancia de afuera en la que se mira la repetición ("" en una de primer nivel). */
export function exteriorActivo(ctx: CtxInstancias, rep: Repeticion, activas: Readonly<Record<string, number>>): string {
  return exteriorDeRuta(rutaActiva(ctx, rep, activas));
}

/** La vuelta que se está mirando en una repetición (entre 1 y las que tiene en la vuelta activa de la de afuera). */
export function instanciaActiva(ctx: CtxInstancias, rep: Repeticion, activas: Readonly<Record<string, number>>): number {
  return vueltaDeRuta(rutaActiva(ctx, rep, activas));
}

/** Cuántas vueltas tiene la repetición en la vuelta activa de la de afuera. */
export function cuantasInstancias(ctx: CtxInstancias, rep: Repeticion, activas: Readonly<Record<string, number>>): number {
  return ctx.instancias.get(claveConteo(rep.nombre, exteriorActivo(ctx, rep, activas))) ?? 0;
}

/** Las vueltas activas que llevan a una instancia: lo que se guarda para ir a ella. */
export function activasParaRuta(ctx: CtxInstancias, rep: Repeticion, ruta: string): Record<string, number> {
  const out: Record<string, number> = {};
  const tramos = ruta.split(".");
  cadenaDe(ctx.repeticiones, rep).forEach((r, i) => {
    if (i < tramos.length) out[claveConteo(r.id, tramos.slice(0, i).join("."))] = Number(tramos[i]);
  });
  return out;
}

/** Lo que leen las condiciones con cada repetición en su instancia activa. */
export function vistaActiva(ctx: ContextoPrueba, activas: Readonly<Record<string, number>>): SimAnswers {
  let out: SimAnswers = ctx.valores;
  [...ctx.repeticiones.values()]
    .sort((a, b) => cadenaDe(ctx.repeticiones, a).length - cadenaDe(ctx.repeticiones, b).length)
    .forEach((rep) => {
      if (!cuantasInstancias(ctx, rep, activas)) return;
      out = vistaDeInstancia(out, rep, rutaActiva(ctx, rep, activas));
    });
  return out;
}
