// Los avisos de un formulario, contados igual en la tarjeta de la biblioteca y en la cabecera del editor (decisión de
// Gonzalo del 2026-12-01: "misma cifra que el editor"). Antes la tarjeta contaba las advertencias de publicación del
// servidor (106 en la Encuesta de medios, todas "no se pudo interpretar" sobre expresiones que el editor lee) y la
// cabecera las del editor (67 notas): dos números distintos con la misma palabra.

import type { XlsformPublicationDiagnostic } from "../../../api/xlsformEditor";
import { buildXlsformIndex } from "../parsing/buildIndex";
import { buildDiagnostics, expresionesLeidas, fusionarDiagnosticos } from "../parsing/diagnostics";
import type { BuilderDiagnostic, XlsformEditorWorkbook } from "../types";

/**
 * Avisos que no impiden publicar (`warn` e `info`), con la misma fusión que la cabecera del editor: los del editor y
 * los del servidor que el editor no descarta. Sin el workbook en esta máquina no hay cómo calcularlos: se usan los del
 * servidor tal como llegan.
 */
export function avisosDelFormulario(
  workbook: XlsformEditorWorkbook | null | undefined,
  delServidor: readonly XlsformPublicationDiagnostic[],
): XlsformPublicationDiagnostic[] {
  if (!workbook) return [...delServidor];
  const index = buildXlsformIndex(workbook);
  const remotos: BuilderDiagnostic[] = delServidor.map((d) => ({ ...d, level: "warn" }));
  return fusionarDiagnosticos(buildDiagnostics(workbook, index), remotos, expresionesLeidas(index))
    .filter((d) => d.level !== "error")
    .map(({ id, title, detail, rowIndex }) => ({ id, title, detail, ...(rowIndex != null ? { rowIndex } : {}) }));
}
