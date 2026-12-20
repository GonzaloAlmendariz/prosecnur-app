// El criterio con que el motor propone los hallazgos del resumen, dicho arriba de la propuesta. Las preguntas clave (H14)
// salieron del panel del gráfico y ya no deciden la propuesta (Gonzalo, 2026-12-20): queda una sola línea.

import { CRITERIO_PROPUESTA } from "./modeloPropuesta";

export function CriterioPropuesta() {
  return <p className="pulso-f6-propuesta-criterio" data-qa="propuesta-criterio" data-qa-geometry-member>{CRITERIO_PROPUESTA}</p>;
}
