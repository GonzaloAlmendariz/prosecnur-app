// Aviso y botón de "Otro, especifique" en la ficha de una selección (2026-12-09). Ver especifiqueOtroModelo.ts.

import { BotonIr } from "./piezasFicha";
import { opcionOtro, yaTieneEspecifique, agregarEspecifique } from "./especifiqueOtroModelo";
import type { BuilderNode, CatalogSummary, XlsformEditorSheet, XlsformEditorWorkbook } from "../../types";

type Props = {
  node: BuilderNode;
  survey: XlsformEditorSheet | null;
  catalogs: readonly CatalogSummary[];
  onEditar: (mutar: (draft: XlsformEditorWorkbook) => void) => void;
  onSeleccionar: (fila: number) => void;
};

export function EspecifiqueOtro({ node, survey, catalogs, onEditar, onSeleccionar }: Props) {
  const { base, listName, orOther } = node.typeInfo;
  if ((base !== "select_one" && base !== "select_multiple") || !listName || orOther || !survey || !node.name) return null;
  const otro = opcionOtro(catalogs, listName);
  if (!otro || yaTieneEspecifique(survey, node.name, otro.codigo)) return null;
  return (
    <div className="xfh-especifique" role="note">
      <p>
        La opción <strong>"{otro.etiqueta}"</strong> no tiene una pregunta para escribir cuál es.
      </p>
      <BotonIr
        onClick={() => {
          // Una sola edición del borrador (dos seguidas se pisan); la pregunta nueva queda justo debajo.
          onEditar((d) => { agregarEspecifique(d, node.rowIndex, otro); });
          onSeleccionar(node.rowIndex + 1);
        }}
      >
        Agregar la pregunta para especificar
      </BotonIr>
    </div>
  );
}
