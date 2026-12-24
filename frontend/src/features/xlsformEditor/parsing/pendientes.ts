// Lo que todavía no se escribió en la pregunta abierta es un pendiente y no un error: contarlo en rojo desde la primera
// letra se confundía con un problema real. Pasa a error al dejar la pregunta o al exportar.

import type { BuilderDiagnostic, BuilderNode } from "../types";

const DE_LA_FILA = /^(label|name|name-(empty)|catalog-(missing|empty)|select-(no|missing)-list|orden-tabla|calculate|seccion-sin-preguntas)-\d+(-|$)/;
const DE_LA_LISTA = /^catalog-(label|code|short)-/;

export function conPendientes(diagnosticos: readonly BuilderDiagnostic[], abierta: BuilderNode | null): BuilderDiagnostic[] {
  if (!abierta) return [...diagnosticos];
  const lista = abierta.typeInfo.listName;
  return diagnosticos.map((d) => {
    const falta = (d.rowIndex === abierta.rowIndex && DE_LA_FILA.test(d.id)) || (!!lista && d.catalogName === lista && DE_LA_LISTA.test(d.id));
    return falta ? { ...d, level: "info", pendiente: true } : d;
  });
}
