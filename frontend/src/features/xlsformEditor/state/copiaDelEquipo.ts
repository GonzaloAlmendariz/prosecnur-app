// El editor conserva en el equipo una copia de cada formulario. Si esa copia es más reciente que la del proyecto (se
// cerró sin guardar, o el envío al motor falló), abrirla en silencio dejaba la pantalla y el archivo con contenidos
// distintos. Se abre siempre la versión del proyecto y la copia se ofrece aparte.

import { cloneWorkbook } from "../parsing/sheetUtils";
import { migrarTextosOrden } from "../ordenTabla/modeloOrdenTabla";
import type { XlsformEditorSheet, XlsformEditorWorkbook } from "../types";
import { scopeKey, type PersistedSnapshot, type ProjectScope } from "./persistence";

const PREFIJO = "pulso.xlsformEditor.copiaDelEquipo.v1";

function clave(scope: ProjectScope, formId: string): string {
  return `${PREFIJO}.${scopeKey(scope)}.${formId}`;
}

/** Las celdas con contenido de una hoja, sin depender del orden de sus columnas ni de filas vacías. */
function contenido(hoja: XlsformEditorSheet | null | undefined): string {
  const filas = (hoja?.rows ?? [])
    .map((fila) => (hoja?.columns ?? [])
      .map((columna, i) => [columna, String(fila[i] ?? "").trim()] as const)
      .filter(([, valor]) => valor !== "")
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
    .filter((fila) => fila.length > 0);
  return JSON.stringify(filas);
}

export function mismoContenido(a: XlsformEditorWorkbook, b: XlsformEditorWorkbook): boolean {
  // Abrir un formulario antiguo pasa sus textos de ordenamiento a columnas propias: esa conversión no es un cambio.
  const [x, y] = [a, b].map((libro) => {
    const copia = cloneWorkbook(libro);
    migrarTextosOrden(copia);
    return copia;
  });
  return contenido(x.survey) === contenido(y.survey)
    && contenido(x.choices) === contenido(y.choices)
    && contenido(x.settings) === contenido(y.settings);
}

/** La copia del equipo, si es más reciente que la del proyecto y dice otra cosa. */
export function copiaSinEnviar(local: PersistedSnapshot | null, proyecto: PersistedSnapshot | null): PersistedSnapshot | null {
  if (!local || !proyecto || local.savedAt <= proyecto.savedAt) return null;
  return mismoContenido(local.workbook, proyecto.workbook) ? null : local;
}

/** Se guarda aparte porque abrir la versión del proyecto reescribe la copia de trabajo del equipo. */
export function apartarCopia(scope: ProjectScope, formId: string, copia: PersistedSnapshot): void {
  try {
    localStorage.setItem(clave(scope, formId), JSON.stringify(copia));
  } catch {
    // Sin espacio en el almacenamiento: la oferta vale mientras el formulario siga abierto.
  }
}

export function leerCopiaApartada(scope: ProjectScope, formId: string): PersistedSnapshot | null {
  try {
    const crudo = localStorage.getItem(clave(scope, formId));
    const copia = crudo ? (JSON.parse(crudo) as PersistedSnapshot) : null;
    return copia?.workbook?.survey && copia.workbook.choices && copia.workbook.settings ? copia : null;
  } catch {
    return null;
  }
}

export function olvidarCopia(scope: ProjectScope, formId: string): void {
  try {
    localStorage.removeItem(clave(scope, formId));
  } catch {
    // Sin almacenamiento no hay copia que olvidar.
  }
}
