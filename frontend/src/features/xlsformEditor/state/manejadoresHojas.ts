// Manejadores del Editor XLSForm (celdas, filas y columnas en bruto). Extraídos de XlsformEditorPage.tsx
// (refactor puro, revamp 2026-10-16): la página los crea con su `updateWorkbook` y su canal de avisos.

import { cambiarIdiomaPrincipal } from "../../../api/idiomasXlsform";
import type { XlsformEditorWorkbook } from "../types";
import { PAPER_COLUMNS } from "../types";
import { columnaProtegida } from "../sheets/hojasModel";
import { renombrarCodigoEnCitas } from "../opciones/renombrarCodigo";
import {
  deleteColumn,
  deleteRow,
  ensureColumn,
  getCell,
  makeSheet,
  replaceVarReferences,
  setCell,
  SURVEY_COLUMNS_WITH_VAR_REFS,
  CHOICES_COLUMNS_WITH_VAR_REFS,
} from "../parsing/sheetUtils";

export type EditableSheetKey = "survey" | "choices" | "settings" | "paper";

export function editableSheet(draft: XlsformEditorWorkbook, sheetName: EditableSheetKey) {
  if (sheetName === "paper" && !draft.paper) draft.paper = makeSheet("paper", PAPER_COLUMNS);
  return draft[sheetName]!;
}

const NAME_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

export function crearManejadoresHojas(
  updateWorkbook: (mutar: (draft: XlsformEditorWorkbook) => void) => void,
  avisarReferencias: (cambiadas: number, anterior: string, nuevo: string) => void,
  avisarCodigos: (cambiadas: number, anterior: string, nuevo: string) => void = () => {},
) {
  function escribirCelda(draft: XlsformEditorWorkbook, sheetName: EditableSheetKey, rowIndex: number, columnName: string, value: string) {
    // Si es la columna `name` de survey, también propagamos referencias (mismo refactor que en
    // updateSurveyField). Sheets no debería ser un escape hatch silencioso para romper referencias.
    if (sheetName === "survey" && columnName === "name") {
      const oldName = getCell(draft.survey, rowIndex, "name");
      const newName = value;
      if (oldName && newName && oldName !== newName && NAME_RE.test(oldName) && NAME_RE.test(newName)) {
        const cellsChanged = replaceVarReferences(draft.survey, oldName, newName, [...SURVEY_COLUMNS_WITH_VAR_REFS])
          + replaceVarReferences(draft.choices, oldName, newName, [...CHOICES_COLUMNS_WITH_VAR_REFS]);
        if (cellsChanged > 0) queueMicrotask(() => avisarReferencias(cellsChanged, oldName, newName));
      }
    }
    // El código de una opción: las condiciones que lo citan lo siguen (opciones/renombrarCodigo.ts).
    if (sheetName === "choices" && columnName === "name") {
      const viejo = getCell(draft.choices, rowIndex, "name");
      const citas = renombrarCodigoEnCitas(draft, getCell(draft.choices, rowIndex, "list_name").trim(), viejo, value, rowIndex);
      if (citas > 0) queueMicrotask(() => avisarCodigos(citas, viejo, value));
    }
    if (sheetName === "settings" && columnName === "default_language" && rowIndex === 0) cambiarIdiomaPrincipal(draft, value);
    setCell(editableSheet(draft, sheetName), rowIndex, columnName, value);
  }

  return {
    sheetsUpdateCell(sheetName: EditableSheetKey, rowIndex: number, columnName: string, value: string) {
      updateWorkbook((draft) => escribirCelda(draft, sheetName, rowIndex, columnName, value));
    },
    /** Varias celdas en un solo cambio del workbook (un rango pegado). */
    sheetsUpdateCells(sheetName: EditableSheetKey, cambios: { fila: number; columna: string; valor: string }[]) {
      if (!cambios.length) return;
      updateWorkbook((draft) => {
        for (const c of cambios) escribirCelda(draft, sheetName, c.fila, c.columna, c.valor);
      });
    },
    sheetsAddRow(sheetName: EditableSheetKey) {
      updateWorkbook((draft) => {
        const sheet = editableSheet(draft, sheetName);
        sheet.rows.push(new Array(sheet.columns.length).fill(""));
      });
    },
    sheetsDeleteRow(sheetName: EditableSheetKey, rowIndex: number) {
      updateWorkbook((draft) => {
        deleteRow(editableSheet(draft, sheetName), rowIndex);
      });
    },
    sheetsMoveRow(sheetName: EditableSheetKey, rowIndex: number, direction: "up" | "down") {
      updateWorkbook((draft) => {
        const sheet = editableSheet(draft, sheetName);
        const target = direction === "up" ? rowIndex - 1 : rowIndex + 1;
        if (target < 0 || target >= sheet.rows.length) return;
        const next = [...sheet.rows];
        [next[rowIndex], next[target]] = [next[target]!, next[rowIndex]!];
        sheet.rows = next;
      });
    },
    sheetsAddColumn(sheetName: EditableSheetKey, columnName: string) {
      updateWorkbook((draft) => {
        ensureColumn(editableSheet(draft, sheetName), columnName);
      });
    },
    sheetsDeleteColumn(sheetName: EditableSheetKey, columnName: string) {
      if (columnaProtegida(sheetName, columnName)) return;
      updateWorkbook((draft) => {
        deleteColumn(editableSheet(draft, sheetName), columnName);
      });
    },
  };
}
