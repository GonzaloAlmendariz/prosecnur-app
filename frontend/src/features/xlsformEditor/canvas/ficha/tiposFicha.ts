// Contrato entre la página y la ficha del Constructor: lo que la ficha lee y lo que puede pedir.

import type { DatosBanco, IdBanco } from "../../banco/modeloBanco";
import type { LogicScope } from "../../logic";
import type { EditorFormulariosPestanaId } from "../../shell/pestanaEditor";
import type { ArregloDiagnostico, BuilderDiagnostic, BuilderNode, BuilderStructure, CatalogSummary, ChoiceItem, XlsformEditorSheet, XlsformEditorWorkbook } from "../../types";

export type AccionesFicha = {
  campo: (field: string, value: string) => void;
  tipo: (base: string) => void;
  obligatoria: (si: boolean) => void;
  asignarLista: (lista: string) => void;
  crearLista: () => void;
  /** Pone en la pregunta una lista del banco (con la cascada, agrega además Provincia y Distrito debajo). Falso si no se pudo. */
  usarDelBanco?: (id: IdBanco, datos: DatosBanco) => boolean;
  duplicar: () => void;
  moverASeccion: (seccionFila: number | null) => void;
  eliminar: () => void;
  alternarRepeticion: () => void;
  seleccionarFila: (rowIndex: number) => void;
  irPestana: (pestana: EditorFormulariosPestanaId, foco: string | null) => void;
  ajuste: (field: string, value: string) => void;
  /** Aplica la corrección que trae un aviso. */
  arreglar?: (arreglo: ArregloDiagnostico) => void;
  editarFormulario: (mutar: (draft: XlsformEditorWorkbook) => void) => void;
};

export type DatosFicha = {
  node: BuilderNode;
  structure: BuilderStructure | null;
  survey: XlsformEditorSheet | null;
  /** La hoja choices entera: la ficha de una pregunta de lugar lee sus columnas `ubigeo` y `zona` (lugares/). */
  choicesHoja?: XlsformEditorSheet | null;
  scope: LogicScope;
  requiredRaw?: string;
  choices: ChoiceItem[];
  catalogs: CatalogSummary[];
  usosPorLista: ReadonlyMap<string, number>;
  avisos: readonly BuilderDiagnostic[];
  acciones: AccionesFicha;
};
