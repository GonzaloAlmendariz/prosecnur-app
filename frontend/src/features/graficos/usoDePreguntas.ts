// En qué láminas se grafica cada pregunta (GI5 de la propuesta de interfaz, 19-12): el contador "variables con gráfico"
// sale de la cabecera y, en su lugar, el selector de preguntas marca "usada en la lámina 8". Se cuentan las preguntas que
// el gráfico dibuja (`var`, `vars`), no los cruces ni los filtros: una pregunta usada sólo para partir otra no está
// "graficada". Módulo puro.

import type { Slide } from "../../api/graficos";
import { SLIDE_GRAF_SLOTS } from "./store";
import { parseVarRef } from "./useVariables";

const CLAVES_PREGUNTA = ["var", "vars"] as const;

function refsDe(valor: unknown): string[] {
  if (typeof valor === "string") {
    const t = valor.trim();
    // `base$*` (todas las de escala de una base, ADR 0135) no nombra una pregunta.
    return t && t !== "*" && !t.endsWith("$*") ? [t] : [];
  }
  if (Array.isArray(valor)) return valor.flatMap(refsDe);
  if (valor && typeof valor === "object") return Object.values(valor as Record<string, unknown>).flatMap(refsDe);
  return [];
}

/** Las preguntas que dibuja cada gráfico de la lámina. */
export function preguntasDeLamina(slide: Pick<Slide, "tipo" | "payload">): string[] {
  const payload = (slide.payload ?? {}) as Record<string, unknown>;
  const out = new Set<string>();
  for (const slot of SLIDE_GRAF_SLOTS[slide.tipo] ?? []) {
    const g = payload[slot] as { args?: Record<string, unknown> } | null | undefined;
    for (const k of CLAVES_PREGUNTA) for (const r of refsDe(g?.args?.[k])) out.add(r);
  }
  return [...out];
}

/** Pregunta → números de lámina (1-based, en orden y sin repetir). Las claves son la referencia tal como la guarda el
 *  plan (`docentes$p5` o `p5`). */
export function laminasPorPregunta(slides: readonly Pick<Slide, "tipo" | "payload">[]): Map<string, number[]> {
  const out = new Map<string, number[]>();
  slides.forEach((s, i) => {
    for (const ref of preguntasDeLamina(s)) {
      const lista = out.get(ref) ?? [];
      if (lista[lista.length - 1] !== i + 1) lista.push(i + 1);
      out.set(ref, lista);
    }
  });
  return out;
}

/**
 * Las láminas donde se usa la pregunta `ref`. Una referencia sin base casa con la misma pregunta guardada con la base
 * `baseSuelta` (y al revés), porque el plan puede guardar las dos formas en un estudio de una sola base.
 */
export function laminasDePregunta(mapa: ReadonlyMap<string, readonly number[]>, ref: string, baseSuelta?: string | null): number[] {
  const { source, name } = parseVarRef(ref);
  const claves = new Set([ref]);
  if (source && source === baseSuelta) claves.add(name);
  if (!source && baseSuelta) claves.add(`${baseSuelta}$${name}`);
  const nums = new Set<number>();
  for (const k of claves) for (const n of mapa.get(k) ?? []) nums.add(n);
  return [...nums].sort((a, b) => a - b);
}

/** "Usada en la lámina 8", "Usada en las láminas 3 y 8", "Usada en las láminas 3, 5 y 8"; vacío si no se usa. */
export function rotuloUso(laminas: readonly number[]): string {
  if (!laminas.length) return "";
  if (laminas.length === 1) return `Usada en la lámina ${laminas[0]}`;
  const lista = laminas.length > 4 ? [...laminas.slice(0, 3).map(String), `${laminas.length - 3} más`] : laminas.map(String);
  return `Usada en las láminas ${lista.slice(0, -1).join(", ")} y ${lista[lista.length - 1]}`;
}
