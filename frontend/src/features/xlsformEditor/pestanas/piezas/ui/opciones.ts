// Rótulos y opciones de los controles de cada pieza (port de OPS, AOPS, FFECHA, CLASES, GLIFO, TONO y de los filtros
// de preguntas de `pieza()` en el prototipo). Las preguntas se muestran por su enunciado; el nombre queda de apoyo.
import type { ClaseParte, ContextoArmador, Nodo, PreguntaArmador } from "../tipos";

export type Opcion = { valor: string; rotulo: string; pregunta?: { tipo: string; nombre: string } };

export const OPS: Opcion[] = [
  { valor: "=", rotulo: "es igual a" }, { valor: "!=", rotulo: "es distinta de" },
  { valor: ">", rotulo: "es mayor que" }, { valor: ">=", rotulo: "es mayor o igual que" },
  { valor: "<", rotulo: "es menor que" }, { valor: "<=", rotulo: "es menor o igual que" },
];
export const AOPS: Opcion[] = [
  { valor: "+", rotulo: "más" }, { valor: "-", rotulo: "menos" }, { valor: "*", rotulo: "por" },
  { valor: "div", rotulo: "dividido entre" }, { valor: "mod", rotulo: "el resto de dividir entre" },
];
export const FFECHA: Opcion[] = [
  { valor: "%d/%m/%Y", rotulo: "día/mes/año" }, { valor: "%Y", rotulo: "año" }, { valor: "%m", rotulo: "mes" },
  { valor: "%d", rotulo: "día" }, { valor: "%H:%M", rotulo: "hora" },
];
export const CLASES: Record<ClaseParte, string> = {
  dig: "dígitos", dig19: "dígitos del 1 al 9", mayus: "letras mayúsculas", minus: "letras minúsculas",
  letra: "letras", espacio: "letras o espacios", sinEspacio: "caracteres sin espacios", fijo: "el texto",
  correo: "un correo completo",
};
export const OPCIONES_CLASE: Opcion[] = (Object.keys(CLASES) as ClaseParte[]).map((k) => ({ valor: k, rotulo: CLASES[k] }));
export const CANTIDAD: Opcion[] = [
  { valor: "exacto", rotulo: "exactamente" }, { valor: "min", rotulo: "al menos" }, { valor: "entre", rotulo: "de" },
];

const GLIFO: Record<string, string> = {
  datetime: "◷", integer: "#", decimal: "1.5", text: "Aa", select_multiple: "✓", select_one: "◉", date: "▦",
  calculate: "fx", calc: "fx",
};
const TONO: Record<string, string> = {
  datetime: "var(--pulso-tipo-fecha)", integer: "var(--pulso-tipo-numero)", decimal: "var(--pulso-tipo-numero)",
  text: "var(--pulso-tipo-texto)", select_one: "var(--pulso-tipo-opciones)", select_multiple: "var(--pulso-tipo-opciones)",
  date: "var(--pulso-tipo-fecha)", calculate: "var(--pulso-tipo-calculo)", calc: "var(--pulso-tipo-calculo)",
};
export const glifo = (tipo: string): string => GLIFO[tipo] ?? "○";
export const tonoTipo = (tipo: string): string => TONO[tipo] ?? "var(--pulso-tipo-seccion)";

export const sinTildes = (t: string): string => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function preguntaDe(ctx: ContextoArmador, nombre: string | null | undefined): PreguntaArmador | undefined {
  if (!nombre) return undefined;
  return nombre === ctx.actual.nombre ? ctx.actual : ctx.preguntas.find((p) => p.nombre === nombre);
}

const comoOpcion = (p: PreguntaArmador): Opcion => ({ valor: p.nombre, rotulo: p.enunciado || p.nombre, pregunta: { tipo: p.tipo, nombre: p.nombre } });
/**
 * Preguntas que ofrece un selector. `conActual`: dentro de "como máximo N vueltas cumplen que" la pregunta de la
 * restricción también se elige, porque ahí se mira en cada vuelta (un solo jefe de hogar se arma con Parentesco en la
 * restricción de Parentesco). Va primera: es la de la vuelta que se está armando.
 */
export const opcionesPregunta = (ctx: ContextoArmador, filtro: (p: PreguntaArmador) => boolean, conActual = false): Opcion[] =>
  [...(conActual && ctx.modo === "restriccion" && ctx.actual.repeticion ? [ctx.actual] : []), ...ctx.preguntas].filter(filtro).map(comoOpcion);

/** ¿La ruta está dentro de una pieza que mira cada vuelta de la repetición de la pregunta ("como máximo N vueltas")? */
export function dentroDeVueltas(raiz: unknown, ruta: readonly (string | number)[]): boolean {
  let o: unknown = raiz;
  for (const k of ruta) {
    if (o && typeof o === "object" && (o as { k?: unknown }).k === "maxVueltas") return true;
    o = o && typeof o === "object" ? (o as Record<string | number, unknown>)[k] : undefined;
  }
  return false;
}

export function opcionesDeLista(ctx: ContextoArmador, p: PreguntaArmador | undefined): Opcion[] {
  if (!p?.lista) return [];
  return ctx.opcionesDe(p.lista).map((o) => ({ valor: o.nombre, rotulo: o.rotulo || o.nombre }));
}

/** Opciones de las categorías de una pieza: las de su primera pregunta o, en Restricciones, las de la actual. */
export function opcionesDeNodo(n: Nodo, ctx: ContextoArmador): Opcion[] {
  const p = n.p1 ?? n.ps?.[0];
  if (p) return opcionesDeLista(ctx, preguntaDe(ctx, p));
  return ctx.modo === "restriccion" ? opcionesDeLista(ctx, ctx.actual) : [];
}

const esFecha = (p: PreguntaArmador) => p.tipo === "date" || p.tipo === "datetime";
const esSeleccion = (p: PreguntaArmador) => p.tipo === "select_one" || p.tipo === "select_multiple";
const esNumero = (p: PreguntaArmador) => p.tipo === "integer" || p.tipo === "decimal";

/** Opciones de un selector simple `@campo`. `enVueltas`: el selector está dentro de "como máximo N vueltas cumplen que". */
export function opcionesCampo(campo: string, n: Nodo, ctx: ContextoArmador, enVueltas = false): Opcion[] {
  switch (campo) {
    case "op": return OPS;
    case "aop": return AOPS;
    case "ff": return FFECHA;
    case "id": return opcionesPregunta(ctx, () => true, enVueltas);
    case "pm": return opcionesPregunta(ctx, (p) => p.tipo === "select_multiple", enVueltas);
    case "pc": return opcionesPregunta(ctx, (p) => p.tipo === "calculate" || p.tipo === "calc" || p.tipo === "select_one");
    case "pr": return opcionesPregunta(ctx, (p) => !!p.repeticion);
    case "pf": return opcionesPregunta(ctx, esFecha, enVueltas);
    case "p1": return opcionesPregunta(ctx, esSeleccion, enVueltas);
    case "rep": return Object.entries(ctx.repeticiones).map(([valor, rotulo]) => ({ valor, rotulo }));
    case "opcion": return opcionesDeLista(ctx, ctx.actual);
    case "opm": return opcionesDeLista(ctx, preguntaDe(ctx, n.pm));
    default: return [];
  }
}

/** Opciones de un selector de varias `@ps` según la pieza. */
export function opcionesPreguntas(n: Nodo, ctx: ContextoArmador): Opcion[] {
  const actual = ctx.modo === "restriccion" ? ctx.actual : null;
  if (n.k === "sumaIgual") return opcionesPregunta(ctx, (p) => p.nombre !== actual?.nombre && esNumero(p));
  if (n.k === "distinta") {
    return opcionesPregunta(ctx, (p) => p.nombre !== actual?.nombre && p.tipo === actual?.tipo && (actual.tipo !== "select_one" || p.lista === actual.lista));
  }
  const primera = preguntaDe(ctx, n.ps?.[0]);
  return opcionesPregunta(ctx, (p) => p.tipo === "select_one" && (!primera || (n.ps ?? []).includes(p.nombre) || p.lista === primera.lista));
}

/** Desde cuántas elegidas el disparador nombra la primera y cuenta el resto: preguntas desde la segunda, opciones desde
 *  la tercera. Con rótulos largos (bilingües) tres opciones unidas por "o" apilaban siete líneas dentro de la pieza. */
const RESUMEN_DESDE = { preguntas: 2, opciones: 3 } as const;

/** Texto del disparador de un selector de varias. Sin ninguna elegida dice qué recibe: "Elegir preguntas", "Elegir opciones". */
export function resumenVarias(opciones: Opcion[], valores: string[], union: string, vacio = "Elegir"): string {
  const elegidas = opciones.filter((o) => valores.includes(o.valor));
  if (!elegidas.length) return vacio;
  const desde = opciones[0]?.pregunta ? RESUMEN_DESDE.preguntas : RESUMEN_DESDE.opciones;
  // "2 más" no se parte entre líneas: el número y "más" van unidos por un espacio que no corta.
  if (elegidas.length >= desde) return `${elegidas[0].rotulo} y ${elegidas.length - 1}\u00a0más`;
  return elegidas.map((o) => o.rotulo).join(union);
}

/** Todas las elegidas, para el nombre accesible del disparador: el texto visible puede resumirlas. */
export function elegidasCompletas(opciones: Opcion[], valores: string[], union: string): string {
  return opciones.filter((o) => valores.includes(o.valor)).map((o) => o.rotulo).join(union);
}

/** Nombre con que se anuncia una pieza: la pregunta por su enunciado, el resto por su nombre corto. */
export function nombrePieza(n: Nodo | null | undefined, ctx: ContextoArmador, nombreCorto: (n: Nodo) => string): string {
  if (!n) return "";
  if (n.k === "preg") return preguntaDe(ctx, n.id)?.enunciado ?? n.id ?? "";
  return nombreCorto(n);
}
