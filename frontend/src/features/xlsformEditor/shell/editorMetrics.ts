// =============================================================================
// shell/editorMetrics.ts — el único conteo del editor (U8)
// =============================================================================
// Una definición para todo el producto:
//   · «preguntas» = preguntas de la encuesta SurveyMonkey (solo en el import);
//   · «campos»    = variables del formulario que reciben respuesta: toda fila
//     con nombre que no es estructura (grupo/repetición) ni nota, sin contar el
//     «Otro (especifique)» `<x>_other` cuando su pregunta madre existe (viaja
//     con ella). Una matriz cuenta una vez por fila.
// Es el mismo criterio del import (`totalCamposFormulario`: 1 por pregunta, o
// sus filas si es matriz) y del calce de campañas en el backend
// (`.sm_mb_alin_preguntas`: sin estructura, sin notas, sin `_other` con madre).
// Antes el editor contaba también notas y `_other` (113 contra 92 en Docentes).
//
// La cabecera del editor y la pestaña Resumen dicen «preguntas» (E9): las
// filas que se le hacen a quien responde, sin notas, cálculos, estructura ni
// metadatos que registra el teléfono (inicio, fin, dispositivo). Es la misma
// cifra en los dos sitios y sale de `esPreguntaDelFormulario`.
// =============================================================================

import type { BuilderDiagnostic, BuilderNode, BuilderStructure } from "../types";
import { esMetadato } from "../kit/tiposPregunta";

/** Una pregunta que se le hace a quien responde: ni nota, ni cálculo, ni estructura, ni metadato, ni campo oculto (lo
 *  llena el enlace o la precarga, no se pregunta; decisión del 2026-12-02, checklist de ocultos y auditoría). */
export function esPreguntaDelFormulario(node: Pick<BuilderNode, "kind" | "typeInfo">): boolean {
  const base = node.typeInfo?.base ?? "";
  return node.kind === "question" && !esMetadato(base) && base !== "hidden";
}

/** Filas técnicas de los rankings escritos fila por fila: la pregunta del ranking cuenta una vez, su grilla no. */
export function filasTecnicasDeRanking(nodes: readonly Pick<BuilderNode, "rankingExpandido">[]): Set<number> {
  return new Set(nodes.flatMap((n) => n.rankingExpandido?.filasTecnicas ?? []));
}

/** Preguntas que se le hacen a quien responde; un ranking cuenta como una. */
export function preguntasDelFormulario(nodes: readonly BuilderNode[]): BuilderNode[] {
  const tecnicas = filasTecnicasDeRanking(nodes);
  return nodes.filter((n) => esPreguntaDelFormulario(n) && !tecnicas.has(n.rowIndex));
}

export function contarPreguntas(nodes: readonly BuilderNode[]): number {
  return preguntasDelFormulario(nodes).length;
}

export type SuiteMetrics = {
  pieces: number;
  /** Preguntas del formulario (`esPreguntaDelFormulario`): la cifra que muestra la cabecera, la misma del Resumen.
   *  Los «campos» (`countFieldsInOutline`) siguen para el import, las tarjetas y el calce de campañas. */
  fields: number;
  sections: number;
  questions: number;
  catalogs: number;
  required: number;
  logicRules: number;
  warnings: number;
  infos: number;
};

export function isQuestionLike(node: Pick<BuilderNode, "kind">): boolean {
  return node.kind === "question" || node.kind === "note" || node.kind === "calculate";
}

export function isSectionLike(node: Pick<BuilderNode, "kind">): boolean {
  return node.kind === "section" || node.kind === "repeat";
}

const STRUCTURAL_OR_NOTE = new Set(["begin_group", "end_group", "begin_repeat", "end_repeat", "note"]);

/**
 * Cuenta campos sobre pares (tipo base, nombre). Lo usan el editor (sobre el
 * outline) y la tarjeta de la biblioteca (sobre la hoja `survey`).
 */
export function countAnswerFields(rows: ReadonlyArray<{ base: string; name: string }>): number {
  const candidates = rows.filter((row) => row.base && row.name && !STRUCTURAL_OR_NOTE.has(row.base));
  const names = new Set(candidates.map((row) => row.name));
  return candidates.filter((row) => {
    const parent = row.name.endsWith("_other") ? row.name.slice(0, -"_other".length) : "";
    return !(parent && names.has(parent));
  }).length;
}

export function countFieldsInOutline(nodes: readonly BuilderNode[]): number {
  return countAnswerFields(
    nodes
      .filter((node) => node.kind !== "section" && node.kind !== "repeat")
      .map((node) => ({ base: node.kind === "note" ? "note" : node.typeInfo?.base ?? "", name: node.name ?? "" })),
  );
}

export function buildSuiteMetrics(
  structure: BuilderStructure | null,
  catalogsCount: number,
  diagnostics: BuilderDiagnostic[],
): SuiteMetrics {
  const nodes = structure?.outline ?? [];
  // El grupo `pX_orden` de un ranking escrito fila por fila es parte de la pregunta, no una sección.
  const tecnicas = filasTecnicasDeRanking(nodes);
  return {
    pieces: nodes.length,
    fields: contarPreguntas(nodes),
    sections: nodes.filter((n) => isSectionLike(n) && !tecnicas.has(n.rowIndex)).length,
    questions: nodes.filter(isQuestionLike).length,
    catalogs: catalogsCount,
    required: nodes.filter((node) => node.required).length,
    logicRules: nodes.filter(
      (node) =>
        node.relevant?.trim() ||
        node.constraint?.trim() ||
        node.calculation?.trim() ||
        node.choiceFilter?.trim(),
    ).length,
    warnings: diagnostics.filter((diagnostic) => diagnostic.level === "warn").length,
    infos: diagnostics.filter((diagnostic) => diagnostic.level === "info").length,
  };
}

export function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

/** «92 campos · 17 secciones»: el par que repiten cabecera, outline y vista completa. */
export function formatFieldSectionPair(fields: number, sections: number): string {
  return `${plural(fields, "campo", "campos")}, ${plural(sections, "sección", "secciones")}`;
}

/** Texto humano del estado de guardado para el chip del header. */
export function formatSaveStatus(dirty: boolean, lastSavedAt: number | null, now = Date.now()): string {
  if (dirty) {
    if (lastSavedAt == null) return "Cambios sin guardar";
    return `Cambios sin guardar (último guardado ${formatRelativeTime(lastSavedAt, now)})`;
  }
  if (lastSavedAt == null) return "Sin cambios desde que se abrió";
  return `Guardado en la biblioteca ${formatRelativeTime(lastSavedAt, now)}. El proyecto se guarda aparte.`;
}

/** Lo que dice el chip: el mismo par que el proyecto y el Dashboard ("Guardado" y "Sin guardar", 2026-12-09). El
 *  detalle con la hora va en el tooltip (`formatSaveStatus`). */
export function etiquetaGuardado(dirty: boolean): string {
  // "en la biblioteca": el editor guarda en la biblioteca del proyecto; el .pulso se guarda aparte y su ficha puede
  // decir "sin guardar" a la vez (mapa de módulos, 2026-12-10).
  return dirty ? "Sin guardar" : "Guardado en la biblioteca";
}

/** Convierte un timestamp ms epoch en frase tipo "hace 4 s" / "hace 2 min". */
export function formatRelativeTime(ts: number, now = Date.now()): string {
  const diffMs = now - ts;
  if (diffMs < 0) return "ahora";
  const sec = Math.floor(diffMs / 1000);
  if (sec < 5) return "ahora";
  if (sec < 60) return `hace ${sec} s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `hace ${min} min`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `hace ${hr} h`;
  const day = Math.floor(hr / 24);
  return `hace ${day} d`;
}
