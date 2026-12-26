// Los avisos de un formulario, contados igual en la tarjeta de la biblioteca y en la cabecera del editor (decisión de
// Gonzalo del 2026-12-01: "misma cifra que el editor"). Antes la tarjeta contaba las advertencias de publicación del
// servidor (106 en la Encuesta de medios, todas "no se pudo interpretar" sobre expresiones que el editor lee) y la
// cabecera las del editor (67 notas): dos números distintos con la misma palabra.

import type { LlaveDelCaso, XlsformPublicationDiagnostic } from "../../../api/xlsformEditor";
import { buildXlsformIndex } from "../parsing/buildIndex";
import { buildDiagnostics, expresionesLeidas, fusionarDiagnosticos } from "../parsing/diagnostics";
import type { BuilderDiagnostic, XlsformEditorWorkbook } from "../types";
import { avisoLlaveDelCaso } from "./llaveDelCaso";

/** Lo que suma al número de avisos: lo que no impide publicar y pide revisar algo. Las notas se listan aparte. */
export const cuentaComoAviso = (d: Pick<BuilderDiagnostic, "level" | "nota" | "pendiente">) => d.level !== "error" && !d.nota && !d.pendiente;

/**
 * Avisos que no impiden publicar (`warn` e `info`), con la misma fusión que la cabecera del editor: los del editor y
 * los del servidor que el editor no descarta. Las notas ("Obligatoria solo cuando se muestra") van aparte y no cuentan.
 * Sin el workbook en esta máquina no hay cómo calcularlos: se usan los del servidor tal como llegan. Con la llave del
 * caso de Material, suma el aviso de que el cuestionario no la pregunta, como la cabecera (`llaveDelCaso.ts`).
 */
export function avisosDelFormulario(
  workbook: XlsformEditorWorkbook | null | undefined,
  delServidor: readonly XlsformPublicationDiagnostic[],
  llave: LlaveDelCaso | null = null,
): { avisos: XlsformPublicationDiagnostic[]; notas: XlsformPublicationDiagnostic[] } {
  if (!workbook) return { avisos: [...delServidor], notas: [] };
  const index = buildXlsformIndex(workbook);
  const remotos: BuilderDiagnostic[] = delServidor.map((d) => ({ ...d, level: "warn" }));
  const llaveAusente = avisoLlaveDelCaso(workbook, llave);
  const locales = [...buildDiagnostics(workbook, index), ...(llaveAusente ? [llaveAusente] : [])];
  const fusion = fusionarDiagnosticos(locales, remotos, expresionesLeidas(index)).filter((d) => d.level !== "error");
  const plano = ({ id, title, detail, rowIndex }: BuilderDiagnostic) => ({ id, title, detail, ...(rowIndex != null ? { rowIndex } : {}) });
  return { avisos: fusion.filter(cuentaComoAviso).map(plano), notas: fusion.filter((d) => d.nota).map(plano) };
}

/** Los errores que el editor muestra en este formulario: con uno solo, Kobo rechaza el archivo. */
export function erroresDelFormulario(workbook: XlsformEditorWorkbook | null | undefined): BuilderDiagnostic[] {
  return workbook ? buildDiagnostics(workbook, buildXlsformIndex(workbook)).filter((d) => d.level === "error") : [];
}
