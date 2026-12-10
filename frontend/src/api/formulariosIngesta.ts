// formulariosIngesta.ts — Formularios como herramienta de ingesta (propuesta aprobada por Gonzalo el 9 dic 2026):
// libro de códigos desde el formulario y el formulario de control o de registro armado desde su contrato.

import { apiFetch, handle, headers } from "./core";
import type { CamposDeEntregable } from "./jobs";
import type { XlsformEditorWorkbook } from "./multiIntegrado";

export type FormatoLibroCodigos = "xlsx" | "docx";

/** El libro de códigos del formulario (variables, opciones y reglas), registrado como entregable de Formularios. */
export async function apiLibroCodigos(workbook: XlsformEditorWorkbook, formato: FormatoLibroCodigos) {
  return handle<{ ok: true; file_id: string; original_name: string; size: number; n_variables: number } & CamposDeEntregable>(
    await apiFetch("/api/xlsform-editor/libro-codigos", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ workbook, formato }),
    }),
  );
}

export type UsoConContrato = "control" | "registro";

export type FormularioPorUso = { ok: true; form_id: string; creado: boolean; nombre: string; uso: UsoConContrato };

/** Abre el formulario del estudio con ese uso o lo crea con los campos que exige su contrato. */
export async function apiFormularioPorUso(uso: UsoConContrato): Promise<FormularioPorUso> {
  const r = await handle<Record<string, unknown>>(
    await apiFetch("/api/xlsform-editor/forms/por-uso", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ uso }),
    }),
  );
  const formId = typeof r.form_id === "string" ? r.form_id.trim() : "";
  if (!formId) throw new Error("El servidor no devolvió el formulario.");
  return {
    ok: true,
    form_id: formId,
    creado: r.creado === true,
    nombre: typeof r.nombre === "string" ? r.nombre : "",
    uso,
  };
}
