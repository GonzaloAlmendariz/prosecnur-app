// Lee y guarda un cuestionario del estudio que no es el abierto en el editor.

import { apiXlsformFormGet } from "../../../api/xlsformEditor";
import { guardarFormularioEnServidor, loadForm, reconcileSnapshotWithBackend, saveForm, type PersistedSnapshot, type ProjectScope } from "../state/persistence";

export type Cuestionario = PersistedSnapshot;

export async function leerCuestionario(scope: ProjectScope, id: string): Promise<Cuestionario> {
  const { form } = await apiXlsformFormGet(id);
  const remoto: PersistedSnapshot | null = form ? {
    workbook: form.workbook,
    savedAt: form.saved_at,
    sourceName: form.source?.original_name ?? null,
    sourceKind: form.source?.kind ?? null,
    source: form.source,
    hallazgos: form.hallazgos,
  } : null;
  const c = reconcileSnapshotWithBackend(loadForm(scope, id), remoto);
  if (!c) throw new Error("El formulario no tiene contenido.");
  return c;
}

/** Primero el proyecto y después la copia de este equipo: si falla, no queda una copia local que el proyecto no tiene. */
export async function guardarCuestionario(scope: ProjectScope, id: string, c: Cuestionario): Promise<void> {
  await guardarFormularioEnServidor(id, c.workbook, c);
  saveForm(scope, id, c.workbook, c);
}
