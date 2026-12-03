// La portada y el separador en la maqueta del lienzo con un formato de cliente (H5 de la re-QA del formato,
// 2026-12-03): recién creadas las láminas con ACNUR, la portada salía como la maqueta genérica, blanca y con barra
// rosada, mientras el PPT la dibuja azul y con su título en mayúsculas. Con un formato que no es el de Pulso se dibuja
// como la pinta su formato (LaminaDeFormato); con Pulso queda la composición de siempre, que sigue sus variantes.

import { PLANTILLA_PULSO, type AparienciaFormato } from "../../formato/modeloFormato";
import type { TipoLaminaFormato } from "../../formato/LaminaDeFormato";

/** El tipo de la lámina del formato que dibuja esta lámina de estructura, o null si queda la composición genérica. */
export function estructuraDelFormato(tipo: string, f: Pick<AparienciaFormato, "plantilla">): TipoLaminaFormato | null {
  if (f.plantilla === PLANTILLA_PULSO) return null;
  if (tipo === "p_slide_portada") return "portada";
  if (tipo === "p_slide_seccion") return "seccion";
  return null;
}
