// Dónde va un cálculo en el formulario (H28, 2026-12-08). Regla:
// 1. Al crearlo todavía no tiene fórmula: va justo después del cálculo que se está viendo en la pestaña (queda junto a
//    los de su tema y en su misma sección); si la pestaña no tiene ninguno, al final del formulario.
// 2. Al guardar la fórmula no se mueve solo. Si lee una pregunta que va después de él, hasta que esa pregunta se
//    responda el cálculo queda vacío: se avisa y se ofrece moverlo justo después de la última que lee. Una pregunta de
//    una repetición que no contiene al cálculo cuenta hasta el final de esa repetición (un cálculo del hogar que suma
//    a los miembros va después de la lista de miembros, no dentro).
// Puro, con tests.

import type { BuilderNode, BuilderStructure } from "../types";

/** Fila después de la cual se crea un cálculo nuevo; null = al final del formulario. */
export function despuesDeAlCrear(enFoco: Pick<BuilderNode, "rowIndex"> | null | undefined): number | null {
  return enFoco ? enFoco.rowIndex : null;
}

/** Última fila que ocupa una pregunta vista desde el cálculo: ella misma o el final de la repetición que la contiene. */
function finVisto(q: BuilderNode, calculo: BuilderNode, structure: BuilderStructure): number {
  let fin = q.rowIndex;
  let id: string | null | undefined = structure.rowToSectionId.get(q.rowIndex) ?? q.sectionId;
  const vistos = new Set<string>();
  while (id && !vistos.has(id)) {
    vistos.add(id);
    const s = structure.sections.get(id);
    if (!s || s.kind === "root") break;
    const contieneAlCalculo = s.rowIndex !== null && s.endRowIndex !== null && calculo.rowIndex > s.rowIndex && calculo.rowIndex < s.endRowIndex;
    if (s.kind === "repeat" && !contieneAlCalculo && s.endRowIndex !== null) fin = Math.max(fin, s.endRowIndex);
    id = s.parentId;
  }
  return fin;
}

export type Reubicacion = {
  /** La pregunta leída que queda más abajo. */
  pregunta: BuilderNode;
  /** Fila después de la cual el cálculo ya tiene esa respuesta (la pregunta o el final de su repetición). */
  despuesDeFila: number;
  /** La pregunta está en una repetición que no contiene al cálculo: se mueve después de la repetición. */
  trasRepeticion: boolean;
};

/** Si el cálculo lee preguntas que van después de él, dónde tendría que ir; null si ya está bien ubicado. */
export function reubicacionNecesaria(calculo: BuilderNode, lee: readonly string[], structure: BuilderStructure | null): Reubicacion | null {
  if (!structure) return null;
  let mejor: Reubicacion | null = null;
  for (const nombre of lee) {
    if (nombre === calculo.name) continue;
    const q = structure.outline.find((n) => n.name === nombre && (n.kind === "question" || n.kind === "calculate"));
    if (!q) continue;
    const fin = finVisto(q, calculo, structure);
    if (fin > calculo.rowIndex && (!mejor || fin > mejor.despuesDeFila)) mejor = { pregunta: q, despuesDeFila: fin, trasRepeticion: fin !== q.rowIndex };
  }
  return mejor;
}
