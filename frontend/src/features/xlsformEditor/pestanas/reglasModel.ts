// Modelo puro de las pestañas Restricciones y Cálculos (revamp 2026-10-16).
// Lee la estructura derivada del survey; no muta nada. Las pestañas y el Constructor
// consumen lo mismo, para que la regla se vea igual en los dos lugares.

import { sugeridasSolas } from "./armador/opcionesSolasModelo";
import type { BuilderNode, BuilderStructure } from "../types";
import { lecturasDe } from "./probarVueltas";

const NUMERICOS = new Set(["integer", "decimal", "range"]);
const FECHAS = new Set(["date", "datetime", "time"]);

/** Referencias `${var}` dentro de una expresión XLSForm, sin repetir y en orden de aparición. */
export function referenciasDe(expresion: string): string[] {
  const vistas: string[] = [];
  for (const m of expresion.matchAll(/\$\{([^}\s]+)\}/g)) {
    if (!vistas.includes(m[1])) vistas.push(m[1]);
  }
  return vistas;
}

export type RestriccionItem = {
  node: BuilderNode;
  /** «con»: ya tiene constraint. «sugerida»: número o fecha sin regla, candidata a una. */
  estado: "con" | "sugerida";
  usa: string[];
  sinMensaje: boolean;
};

export function restriccionesDelFormulario(
  structure: BuilderStructure | null,
  /** Opciones de una lista: una selección múltiple con «Ninguno», «No sabe»… es candidata a «van solas» (E18). */
  opcionesDe: (listName: string) => readonly { name: string; label: string }[] = () => [],
): RestriccionItem[] {
  if (!structure) return [];
  const items: RestriccionItem[] = [];
  for (const node of structure.outline) {
    if (node.kind !== "question") continue;
    const constraint = node.constraint.trim();
    if (constraint) {
      items.push({ node, estado: "con", usa: lecturasDe(constraint).filter((v) => v !== node.name), sinMensaje: !(node.constraint_message ?? "").trim() });
    } else if (NUMERICOS.has(node.typeInfo.base) || FECHAS.has(node.typeInfo.base)) {
      items.push({ node, estado: "sugerida", usa: [], sinMensaje: false });
    } else if (node.typeInfo.base === "select_multiple" && sugeridasSolas(opcionesDe(node.typeInfo.listName)).length) {
      items.push({ node, estado: "sugerida", usa: [], sinMensaje: false });
    }
  }
  return items;
}

/**
 * La pregunta que llega elegida desde la ficha ("Crear en Restricciones") entra en la lista aunque no sea candidata:
 * un texto (formato de DNI o celular) o una selección múltiple sin "Ninguno" (tope de opciones). Antes la pestaña no
 * la listaba y mostraba otra (E5, 2026-12-01). Va primera entre las sugeridas.
 */
export function conPreguntaElegida(items: readonly RestriccionItem[], structure: BuilderStructure | null, elegida: string | null): RestriccionItem[] {
  if (!elegida || !structure || items.some((i) => i.node.name === elegida)) return [...items];
  const node = structure.outline.find((n) => n.kind === "question" && n.name === elegida);
  if (!node) return [...items];
  const primeraSugerida = items.findIndex((i) => i.estado === "sugerida");
  const extra: RestriccionItem = { node, estado: "sugerida", usa: [], sinMensaje: false };
  const corte = primeraSugerida < 0 ? items.length : primeraSugerida;
  return [...items.slice(0, corte), extra, ...items.slice(corte)];
}

export type CalculoItem = {
  node: BuilderNode;
  usa: string[];
  /** Filas que leen este cálculo en relevant, constraint, calculation o choice_filter. */
  loUsan: { node: BuilderNode; columna: "relevant" | "constraint" | "calculation" | "choice_filter" }[];
  vacio: boolean;
  /** Pregunta (no `calculate`) cuya respuesta sale de una fórmula. */
  enPregunta: boolean;
};

export function calculosDelFormulario(structure: BuilderStructure | null): CalculoItem[] {
  if (!structure) return [];
  // También las preguntas con fórmula en `calculation` (un valor que el teléfono propone o fija): el contador de la
  // pestaña no puede dejar fuera cálculos que el formulario sí hace (S13).
  const calculos = structure.outline.filter(
    (n) => n.kind === "calculate" || n.typeInfo.base === "calculate" || (n.kind === "question" && n.calculation.trim() !== ""),
  );
  return calculos.map((node) => {
    const ref = "$" + "{" + node.name + "}";
    const loUsan: CalculoItem["loUsan"] = [];
    for (const otro of structure.outline) {
      if (otro.rowIndex === node.rowIndex) continue;
      if (otro.relevant.includes(ref)) loUsan.push({ node: otro, columna: "relevant" });
      if (otro.constraint.includes(ref)) loUsan.push({ node: otro, columna: "constraint" });
      if (otro.calculation.includes(ref)) loUsan.push({ node: otro, columna: "calculation" });
      if (otro.choiceFilter.includes(ref)) loUsan.push({ node: otro, columna: "choice_filter" });
    }
    const enPregunta = !(node.kind === "calculate" || node.typeInfo.base === "calculate");
    return { node, usa: lecturasDe(node.calculation), loUsan, vacio: !node.calculation.trim(), enPregunta };
  });
}
