// =============================================================================
// logic/evaluate.ts — evaluador del AST de expresiones ODK contra respuestas
// =============================================================================
// Usado por el simulador de formulario (shell/FormSimulator) para decidir qué
// preguntas se muestran según la columna `relevant` y las respuestas actuales.
//
// Cobertura deliberadamente parcial: comparaciones (=, !=, <, <=, >, >=),
// and/or/not, selected(${var}, 'valor'), count-selected, referencias ${var}
// y literales string/número/boolean. Cualquier otro nodo o función lanza
// `UnsupportedExpressionError` — el caller decide el fallback (el simulador
// trata la pregunta como visible y la marca con el badge "lógica avanzada").
//
// Semántica alineada con ODK/XPath 1.0 en lo que importa para un simulador:
//   - Una variable sin responder evalúa a "" (string vacío).
//   - `=`/`!=` comparan numéricamente si ambos lados son numéricos; si no,
//     comparan como strings.
//   - `<`, `<=`, `>`, `>=` son estrictamente numéricos; con operandos no
//     numéricos devuelven false (como NaN en XPath). Una fecha cuenta como
//     días desde 1970-01-01 y una hora como fracción del día, como en ODK.
//   - selected() opera sobre el valor space-separated de un select_multiple.
// =============================================================================

import type { CompareOp, Expr } from "./ast";
import { parseExpression } from "./parse";

/** Valor de respuesta que entiende el simulador. */
export type SimAnswerValue = string | number | string[] | null | undefined;

/** Mapa nombre de variable → respuesta actual. */
export type SimAnswers = Record<string, SimAnswerValue>;

/** Resultado de evaluar la columna `relevant` de una fila. */
export type RelevanceResult = {
  /** Si la pregunta debe mostrarse con las respuestas actuales. */
  visible: boolean;
  /** True si la expresión usa funciones que el evaluador no soporta. */
  advanced: boolean;
};

export class UnsupportedExpressionError extends Error {
  constructor(reason: string) {
    super(`Expresión no soportada por el simulador: ${reason}`);
    this.name = "UnsupportedExpressionError";
  }
}

type EvalValue = string | number | boolean;

/** Clave de `answers` que representa «.» (la respuesta que se valida en un constraint). */
export const RESPUESTA_ACTUAL = ".";

// -----------------------------------------------------------------------------
// Núcleo: evaluar un Expr contra las respuestas
// -----------------------------------------------------------------------------

export function evaluateExpr(expr: Expr, answers: SimAnswers): EvalValue {
  switch (expr.kind) {
    case "ref":
      return normalizeAnswer(answers[expr.name]);
    case "current":
      // En una restricción «.» es la respuesta que se está validando (ver probarRestriccion.ts).
      if (RESPUESTA_ACTUAL in answers) return normalizeAnswer(answers[RESPUESTA_ACTUAL]);
      throw new UnsupportedExpressionError("referencia '.' (valor actual)");
    case "literal":
      return expr.value;
    case "compare":
      return compareValues(
        expr.op,
        evaluateExpr(expr.left, answers),
        evaluateExpr(expr.right, answers),
      );
    case "logical": {
      // Short-circuit: si un operando posterior es "avanzado" pero el
      // resultado ya está decidido, preferimos responder igual que ODK
      // antes que degradar toda la expresión.
      if (expr.op === "and") {
        for (const operand of expr.operands) {
          if (!toBoolean(evaluateExpr(operand, answers))) return false;
        }
        return true;
      }
      for (const operand of expr.operands) {
        if (toBoolean(evaluateExpr(operand, answers))) return true;
      }
      return false;
    }
    case "not":
      return !toBoolean(evaluateExpr(expr.operand, answers));
    case "call":
      return evaluateCall(expr.name, expr.args, answers);
    case "raw":
      throw new UnsupportedExpressionError("sintaxis no reconocida");
  }
}

/**
 * Evalúa la columna `relevant` de una fila contra las respuestas actuales.
 * Nunca lanza: si la expresión está vacía o usa funciones no soportadas,
 * la fila se considera visible (`advanced: true` marca el segundo caso).
 */
export function evaluateRelevance(
  expression: string | null | undefined,
  answers: SimAnswers,
  /** Resuelve antes funciones que dependen de algo más que las respuestas (repeticiones, etiquetas de opciones). */
  preparar?: (expr: Expr, answers: SimAnswers) => Expr,
): RelevanceResult {
  const expr = parseExpression(expression);
  if (!expr) return { visible: true, advanced: false };
  if (expr.kind === "raw") return { visible: true, advanced: true };
  try {
    return { visible: toBoolean(evaluateExpr(preparar ? preparar(expr, answers) : expr, answers)), advanced: false };
  } catch {
    return { visible: true, advanced: true };
  }
}

// -----------------------------------------------------------------------------
// Funciones ODK soportadas
// -----------------------------------------------------------------------------

function evaluateCall(name: string, args: Expr[], answers: SimAnswers): EvalValue {
  const fn = name.toLowerCase();

  if (fn === "selected") {
    if (args.length !== 2) {
      throw new UnsupportedExpressionError("selected() con aridad inesperada");
    }
    const haystack = String(evaluateExpr(args[0]!, answers)).trim();
    const needle = String(evaluateExpr(args[1]!, answers)).trim();
    if (!needle || !haystack) return false;
    return haystack.split(/\s+/).includes(needle);
  }

  if (fn === "selected-at" && args.length === 2) {
    // selected-at(${x}, i): la opción marcada en la posición i (desde 0) de un select_multiple.
    const marcadas = String(evaluateExpr(args[0]!, answers)).trim().split(/\s+/).filter(Boolean);
    const i = toNumberOrNull(evaluateExpr(args[1]!, answers));
    return i != null && Number.isInteger(i) ? marcadas[i] ?? "" : "";
  }

  if (fn === "count-selected") {
    if (args.length !== 1) {
      throw new UnsupportedExpressionError("count-selected() con aridad inesperada");
    }
    const value = String(evaluateExpr(args[0]!, answers)).trim();
    return value ? value.split(/\s+/).length : 0;
  }

  // Funciones que usan las restricciones reales del corpus (formularios tipo, 2026-10-16).
  const arg = (i: number) => evaluateExpr(args[i]!, answers);
  if (fn === "true" && args.length === 0) return true;
  if (fn === "false" && args.length === 0) return false;
  // Hoy en el calendario del dispositivo, como ODK: con toISOString, después de las 7 p. m. en Lima ya era mañana.
  if (fn === "today" && args.length === 0) return fechaLocal(new Date());
  if (fn === "date" && args.length === 1) {
    const v = arg(0);
    if (typeof v === "string" && FECHA.test(v.trim())) return v.trim().slice(0, 10);
    const n = toNumberOrNull(v);
    return n == null ? "" : new Date(Math.floor(n) * DIA_MS).toISOString().slice(0, 10);
  }
  if (fn === "string-length" && args.length === 1) return String(arg(0)).length;
  if ((fn === "number" || fn === "decimal") && args.length === 1) return toNumberOrNull(arg(0)) ?? Number.NaN;
  if (fn === "int" && args.length === 1) {
    const n = toNumberOrNull(arg(0));
    return n == null ? Number.NaN : Math.trunc(n);
  }
  if (fn === "round" && args.length >= 1) {
    const n = toNumberOrNull(arg(0));
    const d = args.length > 1 ? toNumberOrNull(arg(1)) ?? 0 : 0;
    return n == null ? Number.NaN : Math.round(n * 10 ** d) / 10 ** d;
  }
  if (fn === "regex" && args.length === 2) {
    try {
      return new RegExp(String(arg(1))).test(String(arg(0)));
    } catch {
      throw new UnsupportedExpressionError("regex inválido");
    }
  }
  if (fn === "if" && args.length === 3) return toBoolean(arg(0)) ? arg(1) : arg(2);
  // Aritmética: el parser la codifica como llamada con el operador por nombre (los dos modos, ver parse.ts).
  if (ARITMETICA.has(fn) && args.length === 2) {
    const a = toNumberOrNull(arg(0)) ?? Number.NaN;
    const b = toNumberOrNull(arg(1)) ?? Number.NaN;
    if (fn === "+") return a + b;
    if (fn === "-") return a - b;
    if (fn === "*") return a * b;
    if (fn === "div") return a / b;
    return a % b;
  }
  // Funciones de los cálculos reales (sonda de formularios tipo): se evalúan con su semántica ODK simple.
  if (fn === "once" && args.length === 1) return arg(0);
  if (fn === "now" && args.length === 0) return fechaHoraLocal(new Date());
  if (fn === "string" && args.length === 1) return String(arg(0)).trim();
  // normalize-space también junta los espacios de adentro ("1  3" es "1 3"), como en XPath.
  if (fn === "normalize-space" && args.length === 1) return String(arg(0)).replace(/\s+/g, " ").trim();
  if (fn === "concat") return args.map((_, i) => String(arg(i))).join("");
  // Texto (E1): substr cuenta desde 0 y su fin no se incluye, como en ODK.
  if (fn === "substr" && (args.length === 2 || args.length === 3)) {
    const t = String(arg(0));
    const ini = Math.max(0, Math.trunc(num(arg(1))));
    return args.length === 3 ? t.slice(ini, Math.max(ini, Math.trunc(num(arg(2))))) : t.slice(ini);
  }
  if (fn === "contains" && args.length === 2) return String(arg(0)).includes(String(arg(1)));
  if (fn === "starts-with" && args.length === 2) return String(arg(0)).startsWith(String(arg(1)));
  if (fn === "ends-with" && args.length === 2) return String(arg(0)).endsWith(String(arg(1)));
  if (fn === "boolean-from-string" && args.length === 1) return ["true", "1"].includes(String(arg(0)).trim());
  if (fn === "translate" && args.length === 3) {
    const [de, a] = [String(arg(1)), String(arg(2))];
    return [...String(arg(0))].map((c) => { const i = de.indexOf(c); return i < 0 ? c : a[i] ?? ""; }).join("");
  }
  // Números (E1).
  if (MATEMATICAS[fn] && args.length === 1) return MATEMATICAS[fn]!(num(arg(0)));
  if (fn === "pow" && args.length === 2) return num(arg(0)) ** num(arg(1));
  if (fn === "pi" && args.length === 0) return Math.PI;
  if (fn === "atan2" && args.length === 2) return Math.atan2(num(arg(0)), num(arg(1)));
  if ((fn === "max" || fn === "min") && args.length > 1) {
    // Entre valores sueltos (`max(${a}, ${b})`); uno vacío o no numérico da NaN, como en ODK.
    const ns = args.map((_, i) => num(arg(i)));
    return fn === "max" ? Math.max(...ns) : Math.min(...ns);
  }
  if (fn === "date-time" && args.length === 1) {
    const v = arg(0);
    if (typeof v === "string" && FECHA.test(v.trim())) return v.trim();
    const n = toNumberOrNull(v);
    return n == null ? "" : new Date(n * DIA_MS).toISOString();
  }
  if (fn === "distance") {
    // Largo en metros de una línea: una geotraza ("lat lon alt prec;lat lon ...") o varios puntos sueltos.
    const textos = args.map((_, i) => String(arg(i)));
    const puntos = (textos.length === 1 ? textos[0]!.split(";") : textos).map(punto).filter((p): p is [number, number] => p !== null);
    if (puntos.length < 2) return Number.NaN;
    let total = 0;
    for (let i = 1; i < puntos.length; i += 1) total += metrosEntre(puntos[i - 1]!, puntos[i]!);
    return total;
  }
  if (fn === "coalesce" && args.length === 2) {
    const a = arg(0);
    return String(a) === "" ? arg(1) : a;
  }
  if (fn === "boolean" && args.length === 1) return toBoolean(arg(0));
  if (fn === "decimal-date-time" && args.length === 1) return toNumberOrNull(arg(0)) ?? Number.NaN;
  if ((fn === "format-date" || fn === "format-date-time") && args.length === 2) {
    const v = arg(0);
    // Un número es una fecha en días (`format-date(today() + 7, ...)`).
    const fecha = typeof v === "number" && Number.isFinite(v) ? new Date(Math.floor(v) * DIA_MS).toISOString().slice(0, 10) : String(v);
    const fmt = String(arg(1));
    if (!FECHA.test(fecha)) return "";
    return fmt
      .replace("%Y", fecha.slice(0, 4))
      .replace("%m", fecha.slice(5, 7))
      .replace("%n", String(Number(fecha.slice(5, 7))))
      .replace("%d", fecha.slice(8, 10))
      .replace("%e", String(Number(fecha.slice(8, 10))));
  }
  throw new UnsupportedExpressionError(`función ${name}()`);
}

// -----------------------------------------------------------------------------
// Coerciones (semántica XPath 1.0 simplificada)
// -----------------------------------------------------------------------------

/** Un select_multiple se representa space-separated, como en ODK. */
function normalizeAnswer(value: SimAnswerValue): EvalValue {
  if (value == null) return "";
  if (Array.isArray(value)) return value.join(" ");
  return value;
}

function toNumberOrNull(value: EvalValue): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "boolean") return value ? 1 : 0;
  const text = value.trim();
  if (!text) return null;
  const num = Number(text);
  if (Number.isFinite(num)) return num;
  return fechaComoNumero(text);
}

const DIA_MS = 86_400_000;

const num = (v: EvalValue): number => toNumberOrNull(v) ?? Number.NaN;

const MATEMATICAS: Record<string, (x: number) => number> = {
  abs: Math.abs, floor: Math.floor, ceiling: Math.ceil, sqrt: Math.sqrt, exp: Math.exp, exp10: (x) => 10 ** x,
  log: Math.log, log10: Math.log10, sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
};

/** Latitud y longitud de un punto de ODK ("lat lon alt precisión"); null si no lo es. */
function punto(t: string): [number, number] | null {
  const [lat, lon] = t.trim().split(/\s+/).map(Number);
  return Number.isFinite(lat) && Number.isFinite(lon) ? [lat!, lon!] : null;
}

/** Metros entre dos puntos sobre la esfera terrestre (haversine, radio 6 378 100 m como ODK). */
function metrosEntre([la1, lo1]: [number, number], [la2, lo2]: [number, number]): number {
  const r = (g: number) => (g * Math.PI) / 180;
  const a = Math.sin(r(la2 - la1) / 2) ** 2 + Math.cos(r(la1)) * Math.cos(r(la2)) * Math.sin(r(lo2 - lo1) / 2) ** 2;
  return 2 * 6_378_100 * Math.asin(Math.sqrt(a));
}
const SOLO_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;
const HORA = /^(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?$/;

/**
 * Una fecha, una fecha con hora o una hora como número, igual que ODK en una operación numérica: la fecha en días
 * desde 1970-01-01 (`today() - 396`, `today() - date(${nacimiento})`), la fecha con hora en días con decimales y la
 * hora en fracción del día (13:30 es 0.5625), de modo que dos horas se comparan. null si el texto no es nada de eso.
 */
function fechaComoNumero(text: string): number | null {
  const f = SOLO_FECHA.exec(text);
  if (f) return Date.UTC(Number(f[1]), Number(f[2]) - 1, Number(f[3])) / DIA_MS;
  const h = HORA.exec(text);
  if (h) return (Number(h[1]) * 3600 + Number(h[2]) * 60 + Number(h[3] ?? 0)) / 86_400;
  if (FECHA.test(text) && text.includes("T")) {
    const t = Date.parse(text);
    return Number.isNaN(t) ? null : t / DIA_MS;
  }
  return null;
}

const dos = (n: number) => String(n).padStart(2, "0");

/** `AAAA-MM-DD` del calendario local. */
function fechaLocal(d: Date): string {
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

/** Fecha y hora locales con su desfase (`2026-12-06T19:30:00.000-05:00`), como las escribe ODK. */
function fechaHoraLocal(d: Date): string {
  const desfase = -d.getTimezoneOffset();
  const signo = desfase >= 0 ? "+" : "-";
  const abs = Math.abs(desfase);
  const ms = String(d.getMilliseconds()).padStart(3, "0");
  return `${fechaLocal(d)}T${dos(d.getHours())}:${dos(d.getMinutes())}:${dos(d.getSeconds())}.${ms}${signo}${dos(Math.floor(abs / 60))}:${dos(abs % 60)}`;
}

function toBoolean(value: EvalValue): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return Number.isFinite(value) && value !== 0;
  return value.length > 0;
}

const FECHA = /^\d{4}-\d{2}-\d{2}/;

const ARITMETICA = new Set(["+", "-", "*", "div", "mod"]);

function compareValues(op: CompareOp, left: EvalValue, right: EvalValue): boolean {
  // Fechas y horas se comparan como número (ver fechaComoNumero): también una fecha contra `today() - 396`.
  const leftNum = toNumberOrNull(left);
  const rightNum = toNumberOrNull(right);
  switch (op) {
    case "=":
      return leftNum != null && rightNum != null
        ? leftNum === rightNum
        : String(left) === String(right);
    case "!=":
      return leftNum != null && rightNum != null
        ? leftNum !== rightNum
        : String(left) !== String(right);
    case "<":
      return leftNum != null && rightNum != null && leftNum < rightNum;
    case "<=":
      return leftNum != null && rightNum != null && leftNum <= rightNum;
    case ">":
      return leftNum != null && rightNum != null && leftNum > rightNum;
    case ">=":
      return leftNum != null && rightNum != null && leftNum >= rightNum;
  }
}
