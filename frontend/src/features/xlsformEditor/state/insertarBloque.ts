// Cableado de los bloques listos con la página (flujos 2026-12-07): calcula dónde cae el bloque, trae el catálogo del
// banco cuando es una cascada y deja elegida la primera pieza. La lógica de cada bloque vive en bloquesListos.ts.

import { cargarDatosBanco } from "../banco/useDatosBanco";
import type { BuilderSelection, BuilderStructure, XlsformEditorWorkbook } from "../types";
import { indiceInsercion, type DestinoInsercion } from "./accionesConstructor";
import { idDeBloque, insertarCascada, listadoAnterior, insertarListadoPersonas, insertarPorPersona, necesitaBanco, type IdBloque } from "./bloquesListos";

export type CableadoBloque = {
  workbook: XlsformEditorWorkbook | null;
  structure: BuilderStructure | null;
  updateWorkbook: (mutar: (draft: XlsformEditorWorkbook) => void) => void;
  seleccionar: (s: BuilderSelection) => void;
  avisar: (titulo: string, detalle?: string) => void;
};

/** El destino del "+" del encabezado: después de lo elegido, o al final si no hay nada elegido. */
export function destinoDeSeleccion(selection: BuilderSelection | null): DestinoInsercion {
  return selection?.kind === "survey" ? { despuesDeFila: selection.rowIndex, seccionFila: null } : { despuesDeFila: null, seccionFila: null };
}

export async function insertarBloque(c: CableadoBloque, clave: string, destino: DestinoInsercion | null): Promise<void> {
  const { workbook, structure } = c;
  if (!workbook || !structure) return;
  const id: IdBloque = idDeBloque(clave);
  const total = workbook.survey.rows.length;
  const indice = destino && (destino.despuesDeFila != null || destino.seccionFila != null) ? indiceInsercion(structure, destino, total) : total;
  if (necesitaBanco(id)) {
    let datos;
    try {
      datos = (await cargarDatosBanco()).datos;
    } catch (e) {
      c.avisar("No se pudo traer el catálogo de lugares", e instanceof Error ? e.message : undefined);
      return;
    }
    // El catálogo puede tardar la primera vez: la cascada se arma sobre el libro de ese momento, no sobre la copia de
    // antes de la descarga, para no perder lo que se editó mientras tanto. Si cambió el número de filas, el lugar
    // calculado ya no es confiable y el bloque va al final.
    let fila: number | null = null;
    c.updateWorkbook((d) => {
      const donde = d.survey.rows.length === total ? indice : d.survey.rows.length;
      const r = insertarCascada(d, donde, id as Extract<IdBloque, `cascada_${string}`>, datos);
      if (!r) return;
      d.survey = r.libro.survey;
      d.choices = r.libro.choices;
      fila = r.rowIndex;
    });
    if (fila == null) { c.avisar("No se pudo armar la cascada"); return; }
    c.seleccionar({ kind: "survey", rowIndex: fila });
    return;
  }
  if (id === "por_persona" && !listadoAnterior(workbook, indice)) {
    c.avisar("Falta el listado de personas", "Antes de este lugar no hay un listado. Agrega primero \"Listado de personas del hogar\".");
    return;
  }
  let fila: number | null = null;
  let error: string | null = null;
  c.updateWorkbook((d) => {
    const r = id === "listado_personas" ? insertarListadoPersonas(d, indice) : insertarPorPersona(d, indice);
    if ("error" in r) error = r.error;
    else fila = r.rowIndex;
  });
  if (error) c.avisar("No se agregó el bloque", error);
  else if (fila != null) c.seleccionar({ kind: "survey", rowIndex: fila });
}
