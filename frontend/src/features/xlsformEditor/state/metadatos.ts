// Datos automáticos (metadatos) desde "Añadir pieza" (contraste del manual, 2026-12-01). Pedido de Gonzalo: "la
// mayoría de nuestros formularios necesitan hora de inicio y final". Antes solo se creaban en Editor XLSForm.
//
// Un metadato no es una pregunta: lo llena el teléfono, no se pregunta y no se imprime. Va al comienzo del formulario,
// después de los metadatos que ya estén ahí, con su nombre estándar (`start`, `end`…) y sin etiqueta. Si ya existe uno
// del mismo tipo no se repite.

import { insertRecord, rowToRecord } from "../parsing/sheetUtils";
import { esMetadato } from "../kit/tiposPregunta";
import type { XlsformEditorWorkbook } from "../types";

/** Clave del atajo que agrega inicio y fin de una vez. */
export const ALTA_INICIO_FIN = "start+end";

/** Tipos que pide una clave del menú: el atajo da los dos; un metadato, él mismo; otra cosa, ninguno. */
export function metadatosDeClave(base: string): string[] {
  if (base === ALTA_INICIO_FIN) return ["start", "end"];
  return esMetadato(base) ? [base] : [];
}

const tipoDe = (draft: XlsformEditorWorkbook, i: number) => (rowToRecord(draft.survey, i).type ?? "").trim().split(/\s+/)[0] ?? "";

/** Inserta los metadatos que falten. Devuelve la fila del primero agregado (o del que ya estaba) y los agregados. */
export function insertarMetadatos(draft: XlsformEditorWorkbook, tipos: readonly string[]): { rowIndex: number; agregados: string[] } {
  const existentes = new Map<string, number>();
  draft.survey.rows.forEach((_, i) => {
    const t = tipoDe(draft, i);
    if (esMetadato(t) && !existentes.has(t)) existentes.set(t, i);
  });
  // Después del bloque de metadatos que encabeza el formulario.
  let indice = 0;
  while (indice < draft.survey.rows.length && esMetadato(tipoDe(draft, indice))) indice++;
  const usados = new Set(draft.survey.rows.map((_, i) => (rowToRecord(draft.survey, i).name ?? "").trim()));
  const agregados: string[] = [];
  let primera: number | null = null;
  for (const t of tipos) {
    if (existentes.has(t)) {
      primera ??= existentes.get(t)!;
      continue;
    }
    let name = t;
    for (let k = 2; usados.has(name); k++) name = `${t}_${k}`;
    usados.add(name);
    insertRecord(draft.survey, indice, { type: t, name });
    primera ??= indice;
    agregados.push(t);
    indice++;
  }
  return { rowIndex: primera ?? 0, agregados };
}
