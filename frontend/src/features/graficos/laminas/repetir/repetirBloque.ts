// Repetir una lámina de varias premisas por otro bloque de preguntas (pedido de Gonzalo, 20-12): la lámina que junta
// las premisas de una sección (por ejemplo, las barras apiladas de "Gestión") se copia para otra sección con la misma
// escala ("Satisfacción"). Cada copia conserva forma, públicos, ajustes y textos; cambian las premisas que dibuja.

import type { Slide } from "../../../../api/graficos";
import { esRefIndicador } from "../../refIndicador";
import { formatVarRef, parseVarRef, type VarWithSource } from "../../useVariables";
import { graficosDeLamina } from "../selectores/cambioTipoLamina";

const CLAVES = ["var", "vars", "variable", "variables"] as const;

/** Las premisas de la lámina, en su orden, y las bases (públicos) donde las lee. */
export type Bloque = { nombres: string[]; bases: string[]; seccion: string; firma: string };
export type LecturaBloque = { ok: true; bloque: Bloque } | { ok: false; motivo: string };
/** Un bloque al que se puede repetir: una sección con sus preguntas de la misma escala. */
export type BloqueCandidato = { seccion: string; nombres: string[]; rotulos: string[] };

const firmaDe = (v?: VarWithSource) => v?.scale_signature || v?.list_name || v?.tipo || "";

function listas(slide: Pick<Slide, "tipo" | "payload">): { refs: string[]; sueltas: boolean } {
  const refs: string[] = [];
  let sueltas = false;
  for (const { grafico } of graficosDeLamina(slide)) {
    for (const k of CLAVES) {
      const v = grafico.args?.[k];
      if (typeof v === "string" && v.trim()) { sueltas = true; refs.push(v.trim()); }
      if (Array.isArray(v)) refs.push(...v.filter((x): x is string => typeof x === "string" && !!x.trim()));
    }
  }
  return { refs: refs.filter((r) => !esRefIndicador(r)), sueltas };
}

/** El bloque de premisas de la lámina, si las dibuja en listas (multiapilada, batería) y con una misma escala. */
export function bloqueDeLamina(slide: Pick<Slide, "tipo" | "payload">, variables: readonly VarWithSource[]): LecturaBloque {
  const { refs, sueltas } = listas(slide);
  const nombres: string[] = [];
  const bases: string[] = [];
  for (const r of refs) {
    const { name, source } = parseVarRef(r);
    if (!name || name === "*") return { ok: false, motivo: "Esta lámina no se arma sobre preguntas elegidas." };
    if (!nombres.includes(name)) nombres.push(name);
    if (source && !bases.includes(source)) bases.push(source);
  }
  if (nombres.length < 2) return { ok: false, motivo: "La lámina no junta varias premisas." };
  if (sueltas) return { ok: false, motivo: "Cada gráfico dibuja su propia pregunta; se repiten láminas de una pregunta o de varias premisas en un solo gráfico." };
  const vars = nombres.map((n) => variables.find((v) => v.name === n && (!bases.length || bases.includes(v.source))));
  const firmas = new Set(vars.map(firmaDe));
  if (firmas.size > 1) return { ok: false, motivo: "Las premisas de la lámina usan escalas distintas." };
  const secciones = new Set(vars.map((v) => v?.seccion?.trim() || ""));
  return { ok: true, bloque: { nombres, bases, seccion: secciones.size === 1 ? [...secciones][0] : "", firma: [...firmas][0] } };
}

/** Las otras secciones con dos o más preguntas de la misma escala, presentes en todos los públicos de la lámina. */
export function bloquesCandidatos(bloque: Bloque, variables: readonly VarWithSource[]): BloqueCandidato[] {
  const porSeccion = new Map<string, Map<string, VarWithSource[]>>();
  for (const v of variables) {
    const seccion = v.seccion?.trim();
    if (!seccion || v.graphable === false || firmaDe(v) !== bloque.firma) continue;
    if (bloque.bases.length && !bloque.bases.includes(v.source)) continue;
    const m = porSeccion.get(seccion) ?? new Map<string, VarWithSource[]>();
    m.set(v.name, [...(m.get(v.name) ?? []), v]);
    porSeccion.set(seccion, m);
  }
  const mismas = (a: string[]) => a.length === bloque.nombres.length && a.every((n) => bloque.nombres.includes(n));
  return [...porSeccion.entries()].flatMap(([seccion, m]) => {
    const ok = [...m.entries()].filter(([, vs]) => !bloque.bases.length || bloque.bases.every((b) => vs.some((v) => v.source === b)));
    const nombres = ok.map(([n]) => n);
    // La sección propia no es otro bloque, aunque traiga más preguntas que la lámina.
    if (nombres.length < 2 || mismas(nombres) || (!!bloque.seccion && seccion === bloque.seccion)) return [];
    return [{ seccion, nombres, rotulos: ok.map(([n, vs]) => vs[0].label?.trim() || n) }];
  });
}

/** Una lista de refs con las premisas nuevas, en el mismo orden que la original (por público o por premisa). */
function listaNueva(original: string[], bloque: Bloque, nuevas: string[]): string[] {
  const bases = bloque.bases;
  if (!bases.length) return [...nuevas];
  const porPublico = original.length > 1 && parseVarRef(original[0]).source === parseVarRef(original[1]).source;
  const basesDeLista = [...new Set(original.map((r) => parseVarRef(r).source))];
  return porPublico
    ? basesDeLista.flatMap((b) => nuevas.map((n) => formatVarRef(b, n, true)))
    : nuevas.flatMap((n) => basesDeLista.map((b) => formatVarRef(b, n, true)));
}

/** La copia de la lámina con las premisas de otro bloque. Un título o antetítulo igual a la sección vieja pasa a la nueva. */
export function payloadConBloque(slide: Pick<Slide, "tipo" | "payload">, bloque: Bloque, nuevo: BloqueCandidato): Record<string, unknown> {
  const payload = JSON.parse(JSON.stringify(slide.payload ?? {})) as Record<string, unknown>;
  const esSeccion = (t: unknown) => !!bloque.seccion && typeof t === "string" && t.trim() === bloque.seccion;
  for (const { slot } of graficosDeLamina(slide)) {
    const g = payload[slot] as { args?: Record<string, unknown> };
    if (!g?.args) continue;
    for (const k of CLAVES) {
      const v = g.args[k];
      if (Array.isArray(v)) g.args[k] = listaNueva(v.filter((x): x is string => typeof x === "string"), bloque, nuevo.nombres);
    }
    if (esSeccion(g.args.titulo)) g.args.titulo = nuevo.seccion;
  }
  for (const campo of ["titulo", "antetitulo"]) if (esSeccion(payload[campo])) payload[campo] = nuevo.seccion;
  return payload;
}
