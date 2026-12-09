// Cabecera de las pestañas de lista y detalle del editor (auditoría estética F1, 2026-12-09): Constructor, Editor
// XLSForm, Listas de opciones, Restricciones, Cálculos y Experimentos. La página la pone sobre la pestaña con las
// cifras que conoce; las de página completa dibujan la suya con sus controles. Restricciones, Cálculos y Listas
// llevan su conteo en la cabecera de la lista, así que aquí no se repite.

import type { ReactNode } from "react";

import type { EditorFormulariosPestanaId } from "../../../lib/navegacion/catalogos/editorFormularios";
import { CabeceraDePestana, chipConteo } from "./CabeceraDePestana";

const DE_LISTA: ReadonlySet<EditorFormulariosPestanaId> = new Set(["constructor", "hojas", "opciones", "restricciones", "calculos", "experimentos"]);

export function cabeceraDePestanaLista(
  pestana: EditorFormulariosPestanaId,
  escalasRepetidas: number,
): ReactNode {
  if (!DE_LISTA.has(pestana)) return null;
  if (pestana === "opciones") {
    return (
      <CabeceraDePestana pestana="opciones" chips={
        escalasRepetidas ? [chipConteo("repetidas", escalasRepetidas, "escala repetida", "escalas repetidas", { tono: "warn" as const, rank: 1 as const })] : []
      } />
    );
  }
  return <CabeceraDePestana pestana={pestana} />;
}
