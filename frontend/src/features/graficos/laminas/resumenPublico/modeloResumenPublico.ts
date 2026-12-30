// "Resumen de un público": qué público dibuja la lámina, cómo se pasa a otro con las mismas preguntas y cómo se arma la
// lámina de cada uno de los demás. Un público es una base del estudio o, con una sola base, una respuesta de la pregunta
// que los separa. Entre bases, cada pregunta se empareja por la matriz de equivalencias (ADR 0062); sin fila en la matriz,
// por su nombre solo si el enunciado y el tipo también coinciden, porque "p6" suele ser otra pregunta en otra base. La que
// no tiene par se queda como estaba y el panel lo dice.

import type { GraficadorRef, Slide } from "../../../../api/graficos";
import { formatVarRef, parseVarRef, type VarWithSource } from "../../useVariables";
import { esRefIndicador } from "../../refIndicador";
import type { EquivalenciaFila } from "../../../../api/equivalencias";
import { codigosDe, leerReglas, nuevaRegla, valorDeCodigos, type ReglaFiltro } from "../filtros/modeloFiltros";
import { graficosDeLamina } from "../selectores/cambioTipoLamina";
import { SLIDE_GRAF_SLOTS } from "../../store";

export const LAMINA_RESUMEN_PUBLICO = "p_slide_resumen_publico";

/** Los argumentos que nombran preguntas; los demás textos de un gráfico no se tocan aunque lleven "$". */
const ARGS_DE_PREGUNTA = ["var", "vars", "variable", "variables", "cruce", "cruces", "frecuencias"] as const;

function mapear(v: unknown, f: (ref: string) => string): unknown {
  if (typeof v === "string") return v.trim() ? f(v) : v;
  if (Array.isArray(v)) return v.map((x) => mapear(x, f));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, mapear(x, f)]));
  return v;
}

function refsDeGrafico(g: GraficadorRef): string[] {
  const out: string[] = [];
  for (const k of ARGS_DE_PREGUNTA) mapear((g.args as Record<string, unknown> | undefined)?.[k], (r) => { if (!esRefIndicador(r)) out.push(r); return r; });
  return out;
}

const fuenteDe = (ref: string, baseActiva: string | null) => parseVarRef(ref).source || baseActiva;

/** El público de la lámina: la base de la mayoría de sus preguntas. `null` sin preguntas. */
export function publicoDeLamina(slide: Pick<Slide, "tipo" | "payload">, baseActiva: string | null): string | null {
  const veces = new Map<string, number>();
  for (const { grafico } of graficosDeLamina(slide)) {
    for (const b of new Set(refsDeGrafico(grafico).map((r) => fuenteDe(r, baseActiva)))) if (b) veces.set(b, (veces.get(b) ?? 0) + 1);
  }
  return [...veces.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/** Los lugares cuyo gráfico lee otra base que la del público de la lámina. */
export function fueraDelPublico(slide: Pick<Slide, "tipo" | "payload">, publico: string | null, baseActiva: string | null): Record<string, string> {
  if (!publico) return {};
  return Object.fromEntries(graficosDeLamina(slide).flatMap(({ slot, grafico }) => {
    const otra = refsDeGrafico(grafico).map((r) => fuenteDe(r, baseActiva)).find((b) => b && b !== publico);
    return otra ? [[slot, otra]] : [];
  }));
}

const mismo = (a: string | undefined, b: string | undefined) => !!a?.trim() && a.trim().replace(/\s+/g, " ").toLowerCase() === b?.trim().replace(/\s+/g, " ").toLowerCase();

/** La misma pregunta en otra base; `null` si no consta que sea la misma. */
export function preguntaEnBase(
  nombre: string, desde: string | null, base: string, variables: readonly VarWithSource[], filas: readonly EquivalenciaFila[],
): string | null {
  const existe = (n: string | undefined) => (n ? variables.find((v) => v.source === base && v.name === n) : undefined);
  const fila = desde ? filas.find((f) => !f.sugerida && f.variables[desde] === nombre && existe(f.variables[base])) : undefined;
  if (fila) return fila.variables[base];
  const otra = existe(nombre);
  const propia = variables.find((v) => v.source === desde && v.name === nombre);
  return otra && propia && otra.tipo === propia.tipo && mismo(otra.label, propia.label) ? nombre : null;
}

/**
 * Los filtros del gráfico en otra base, o la pregunta que no pasa: sin par en esa base, o con otra respuesta en el mismo
 * código. Sin esta comprobación la copia quedaría sin casos o con los de otra población.
 */
function filtrosEnBase(
  filtros: unknown, origen: string | null, base: string, variables: readonly VarWithSource[], filas: readonly EquivalenciaFila[],
): { filtros: unknown } | { falta: string } {
  const pasar = (ref: string, codigos: string[]): string | null => {
    const { source, name } = parseVarRef(ref);   // un nombre suelto es de la base del gráfico
    const desde = source || origen;
    const nueva = desde === base ? name : preguntaEnBase(name, desde, base, variables, filas);
    if (nueva === null) return null;
    const respuestas = (fuente: string | null, n: string) => variables.find((v) => v.source === fuente && v.name === n)?.choices ?? [];
    const antes = respuestas(desde, name); const despues = respuestas(base, nueva);
    const rotulo = (lista: typeof antes, c: string) => lista.find((o) => o.name === c)?.label;
    if (antes.length && codigos.some((c) => !mismo(rotulo(antes, c), rotulo(despues, c)))) return null;
    return source ? formatVarRef(base, nueva, true) : nueva;
  };
  const leidos = leerReglas(filtros);
  if (Array.isArray(leidos)) {
    const reglas: ReglaFiltro[] = [];
    for (const r of leidos) {
      const v = r.variable.trim() ? pasar(r.variable, codigosDe(r)) : r.variable;
      if (v === null) return { falta: r.variable };
      reglas.push({ ...r, variable: v });
    }
    return { filtros: reglas.length ? reglas : filtros };
  }
  const fijo: Record<string, unknown> = {};
  for (const f of leidos.fijo) {
    const v = pasar(f.variable, f.valores);
    if (v === null) return { falta: f.variable };
    fijo[v] = (filtros as Record<string, unknown>)[f.variable];
  }
  return { filtros: fijo };
}

export type CambioDePublico = { payload: Record<string, unknown>; faltan: { slot: string; ref: string }[] };

/** Las mismas preguntas y filtros en otra base. Un gráfico con alguna pregunta o filtro sin par en esa base se conserva entero. */
export function conPublico(
  slide: Pick<Slide, "tipo" | "payload">, base: string, variables: readonly VarWithSource[], baseActiva: string | null,
  filas: readonly EquivalenciaFila[] = [],
): CambioDePublico {
  const payload = { ...((slide.payload ?? {}) as Record<string, unknown>) };
  const faltan: CambioDePublico["faltan"] = [];
  const rotulo = (fuente: string | null, nombre: string) => variables.find((v) => v.source === fuente && v.name === nombre)?.label?.trim();
  const par = (r: string): string | null => {
    const { source, name } = parseVarRef(r);
    return name === "*" ? name : preguntaEnBase(name, source || baseActiva, base, variables, filas);
  };
  for (const { slot, grafico } of graficosDeLamina(slide)) {
    const refs = refsDeGrafico(grafico);
    if (refs.every((r) => fuenteDe(r, baseActiva) === base)) continue;
    const falta = refs.find((r) => par(r) === null);
    if (falta) { faltan.push({ slot, ref: falta }); continue; }
    const args = { ...((grafico.args ?? {}) as Record<string, unknown>) };
    if (args.filtros) {
      const f = filtrosEnBase(args.filtros, fuenteDe(refs[0], baseActiva), base, variables, filas);
      if ("falta" in f) { faltan.push({ slot, ref: f.falta }); continue; }
      args.filtros = f.filtros;
    }
    for (const k of ARGS_DE_PREGUNTA) if (k in args) args[k] = mapear(args[k], (r) => (esRefIndicador(r) ? r : formatVarRef(base, par(r) as string, true)));
    // Un título que era el enunciado de la pregunta sigue al enunciado del otro público.
    const primera = refs[0] ? parseVarRef(refs[0]) : null;
    if (primera && typeof args.titulo === "string" && mismo(args.titulo, rotulo(primera.source || baseActiva, primera.name))) {
      args.titulo = rotulo(base, par(refs[0]) as string) ?? args.titulo;
    }
    payload[slot] = { ...grafico, args };
  }
  return { payload, faltan };
}

// ---- Una sola base: el público es una respuesta de la pregunta que los separa ------------------------------------------

export type PublicoPorRespuesta = { variable: string; codigo: string };

const reglasDe = (g: GraficadorRef): ReglaFiltro[] => { const r = leerReglas((g.args as Record<string, unknown> | undefined)?.filtros); return Array.isArray(r) ? r : []; };

/** La respuesta que acota a todos los gráficos de la lámina; `null` si no hay una común. */
export function respuestaDelPublico(slide: Pick<Slide, "tipo" | "payload">): PublicoPorRespuesta | null {
  const graficos = graficosDeLamina(slide).map((g) => reglasDe(g.grafico));
  const una = (r: ReglaFiltro) => (r.op === "in" || r.op === "eq") && codigosDe(r).length === 1;
  const comun = (graficos[0] ?? []).find((r) => una(r) && graficos.every((rs) => rs.some((x) => una(x) && x.variable === r.variable && codigosDe(x)[0] === codigosDe(r)[0])));
  return comun ? { variable: comun.variable, codigo: codigosDe(comun)[0] } : null;
}

/** El gráfico acotado a ese público; sus demás filtros quedan. `null` quita la regla de `anterior`. */
export function acotar(g: GraficadorRef, publico: PublicoPorRespuesta | null, anterior: string | null = null): GraficadorRef {
  const quitar = new Set([publico?.variable, anterior].filter(Boolean));
  const reglas = reglasDe(g).filter((r) => !quitar.has(r.variable));
  if (publico) reglas.push({ ...nuevaRegla(), variable: publico.variable, op: "in", ...valorDeCodigos([publico.codigo]) });
  const { filtros: _filtros, ...args } = (g.args ?? {}) as Record<string, unknown>;
  return { ...g, args: reglas.length ? { ...args, filtros: reglas } : args };
}

export function conRespuesta(slide: Pick<Slide, "tipo" | "payload">, publico: PublicoPorRespuesta | null, anterior: string | null = null): Record<string, unknown> {
  const payload = { ...((slide.payload ?? {}) as Record<string, unknown>) };
  for (const { slot, grafico } of graficosDeLamina(slide)) payload[slot] = acotar(grafico, publico, anterior);
  return payload;
}

// ---- La lámina de otro público ------------------------------------------------------------------------------------------

const escapar = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * El título para otro público: si solo nombra al de esta lámina, con el nombre del otro. Un título con cifras, o que no
 * lo nombra, es de este público y la copia sale sin título.
 */
export function tituloParaOtro(titulo: unknown, desde: string, hacia: string): string {
  const t = typeof titulo === "string" ? titulo.trim() : "";
  if (!t || !desde.trim() || /\d/.test(t)) return "";
  const re = new RegExp(`(?<!\\p{L})${escapar(desde.trim())}(?!\\p{L})`, "giu");
  const nuevo = t.replace(re, (m) => (m[0] === m[0].toLocaleLowerCase("es") ? hacia.toLocaleLowerCase("es") : hacia));
  return nuevo === t ? "" : nuevo;
}

/** La lámina de otro público a partir de sus gráficos: sin la base ni la nota escritas para el primero, y sin los gráficos
 *  que no tienen par (su lugar queda vacío para elegir otra pregunta). */
export function laminaParaPublico(
  slide: Slide, cambio: CambioDePublico, nombres: { desde: string; hacia: string }, id: string,
): Slide {
  const payload = { ...cambio.payload };
  for (const f of cambio.faltan) payload[f.slot] = null;
  payload.titulo = tituloParaOtro(payload.titulo, nombres.desde, nombres.hacia);
  for (const k of ["base", "pie", "nota"]) if (typeof payload[k] === "string") payload[k] = "";
  return { id, tipo: slide.tipo, payload };
}

/** Intercambia dos lugares de la lámina con su gráfico completo. */
export function intercambiar(slide: Pick<Slide, "payload">, a: string, b: string): Record<string, unknown> {
  const p = (slide.payload ?? {}) as Record<string, unknown>;
  return { [a]: p[b] ?? null, [b]: p[a] ?? null };
}

export const lugaresDeLamina = (slide: Pick<Slide, "tipo">): readonly string[] => SLIDE_GRAF_SLOTS[slide.tipo] ?? [];

/** Las láminas "Resumen de un público" del informe. */
export const resumenes = (slides: readonly Slide[]): Slide[] => slides.filter((s) => s.tipo === LAMINA_RESUMEN_PUBLICO);
