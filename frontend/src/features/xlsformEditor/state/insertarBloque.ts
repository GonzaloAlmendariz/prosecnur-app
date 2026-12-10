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
  /** Formulario activo, para no escribir la cascada en otro si se cambió durante la descarga. */
  formId?: string | null;
  /** El cableado del render más reciente; después de esperar el catálogo se escribe con este, no con el del clic. */
  ahora?: () => CableadoBloque | null;
  /** Abre el diálogo de "Ubicar la encuesta", que escribe el bloque en la fila `indice`. */
  abrirUbicarEncuesta?: (indice: number) => void;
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
  if (id === "ubicar_encuesta") {
    if (c.abrirUbicarEncuesta) c.abrirUbicarEncuesta(indice);
    else c.avisar("No se agregó el bloque", "Este bloque se agrega desde el editor de formularios.");
    return;
  }
  if (necesitaBanco(id)) {
    let datos;
    try {
      datos = (await cargarDatosBanco()).datos;
    } catch (e) {
      c.avisar("No se pudo traer el catálogo de lugares", e instanceof Error ? e.message : undefined);
      return;
    }
    // El catálogo puede tardar la primera vez: la cascada se escribe con el libro de ese momento (el cableado más
    // reciente), no con la copia del clic, para no perder lo que se editó mientras tanto. Si cambió el número de filas,
    // el lugar calculado ya no es confiable y el bloque va al final; si se cambió de formulario, no se escribe.
    const v = c.ahora?.() ?? c;
    if (!v.workbook || (c.formId !== undefined && v.formId !== c.formId)) {
      c.avisar("No se agregó la cascada", "Se cambió de formulario mientras se traía el catálogo de lugares.");
      return;
    }
    let fila: number | null = null;
    v.updateWorkbook((d) => {
      const donde = d.survey.rows.length === total ? indice : d.survey.rows.length;
      const r = insertarCascada(d, donde, id as Extract<IdBloque, `cascada_${string}`>, datos);
      if (!r) return;
      d.survey = r.libro.survey;
      d.choices = r.libro.choices;
      fila = r.rowIndex;
    });
    if (fila == null) { c.avisar("No se pudo armar la cascada"); return; }
    v.seleccionar({ kind: "survey", rowIndex: fila });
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
