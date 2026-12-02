// Datos automáticos (metadatos) desde "Añadir pieza" (contraste del manual, 2026-12-01). Pedido de Gonzalo: "la
// mayoría de nuestros formularios necesitan hora de inicio y final". Antes solo se creaban en Editor XLSForm.
//
// Un metadato no es una pregunta: lo llena el teléfono, no se pregunta y no se imprime. Va al comienzo del formulario,
// después de los metadatos que ya estén ahí, con su nombre estándar (`start`, `end`…) y sin etiqueta. Si ya existe uno
// del mismo tipo no se repite.
//
// Los campos ocultos con rol (2026-12-02, ocultos/modeloOcultos.ts) entran por el mismo camino: al comienzo y fuera
// de toda sección, porque el enlace que los llena no llega a un campo dentro de un grupo. El token y el público no se
// repiten; un valor fijo o un identificador pueden ser varios.

import { insertRecord, rowToRecord, setCell } from "../parsing/sheetUtils";
import { esMetadato } from "../kit/tiposPregunta";
import { COLUMNA_OCULTO, definicionRol, filaConRol, rolDeClave, rolDeFila } from "../ocultos/modeloOcultos";
import type { XlsformEditorWorkbook } from "../types";

/** Clave del atajo que agrega inicio y fin de una vez. */
export const ALTA_INICIO_FIN = "start+end";

/** Tipos que pide una clave del menú: el atajo da los dos; un metadato, él mismo; otra cosa, ninguno. */
export function metadatosDeClave(base: string): string[] {
  if (base === ALTA_INICIO_FIN) return ["start", "end"];
  if (rolDeClave(base)) return [base];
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
    const rol = rolDeClave(t);
    if (rol) {
      const def = definicionRol(rol);
      const ya = def.unico ? filaConRol(draft.survey, rol) : null;
      if (ya != null) {
        primera ??= ya;
        continue;
      }
      // Un oculto sin rol con el código de siempre (`t`, `publico`) es ese campo: se marca en lugar de crear `t_2`,
      // que el enlace no llenaría.
      const mismo = draft.survey.rows.findIndex((_, i) => tipoDe(draft, i) === "hidden" && (rowToRecord(draft.survey, i).name ?? "").trim() === def.codigo && !rolDeFila(rowToRecord(draft.survey, i)));
      if (def.unico && mismo >= 0) {
        setCell(draft.survey, mismo, COLUMNA_OCULTO, rol);
        primera ??= mismo;
        agregados.push(t);
        continue;
      }
      let name = def.codigo;
      for (let k = 2; usados.has(name); k++) name = `${def.codigo}_${k}`;
      usados.add(name);
      // Después de los ocultos que ya encabezan el formulario, en el orden en que se crean.
      let enOcultos = indice;
      while (enOcultos < draft.survey.rows.length && tipoDe(draft, enOcultos) === "hidden") enOcultos++;
      insertRecord(draft.survey, enOcultos, { type: "hidden", name, [COLUMNA_OCULTO]: rol });
      primera ??= enOcultos;
      agregados.push(t);
      continue;
    }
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
