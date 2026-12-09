// La llave del caso en el cuestionario (decisión de Gonzalo del 2026-12-09, "Llave de Material").
//
// Material de campo declara con qué columna se identifica a cada persona de la base del cliente (por ejemplo
// "Código de usuario"). Monitoreo empareja cada respuesta con su caso por esa llave, así que el cuestionario tiene
// que preguntarla. Si ninguna pregunta la trae, el editor lo avisa: sin ella, la respuesta queda sin caso.

import type { LlaveDelCaso } from "../../../api/xlsformEditor";
import type { BuilderDiagnostic, XlsformEditorWorkbook } from "../types";

export const ID_AVISO_LLAVE_DEL_CASO = "llave-del-caso-ausente";

const normalizar = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

const ESTRUCTURA = /^(begin|end)[ _](group|repeat)$/i;

/** ¿Alguna pregunta del cuestionario trae la llave, por nombre o por etiqueta? */
export function preguntaLaLlave(workbook: XlsformEditorWorkbook, llave: LlaveDelCaso): boolean {
  const { columns, rows } = workbook.survey;
  const iTipo = columns.indexOf("type");
  const iNombre = columns.indexOf("name");
  const iEtiquetas = columns.flatMap((c, i) => (c === "label" || c.startsWith("label::") ? [i] : []));
  const buscadas = new Set([normalizar(llave.nombre), normalizar(llave.campo)].filter(Boolean));
  return rows.some((fila) => {
    if (ESTRUCTURA.test(String(fila[iTipo] ?? "").trim())) return false;
    const textos = [iNombre, ...iEtiquetas].map((i) => normalizar(String(fila[i] ?? "")));
    return textos.some((t) => t !== "" && buscadas.has(t));
  });
}

/** El aviso cuando el cuestionario no pregunta la llave del caso; `null` si la pregunta o si no hay llave. */
export function avisoLlaveDelCaso(
  workbook: XlsformEditorWorkbook | null | undefined,
  llave: LlaveDelCaso | null | undefined,
): BuilderDiagnostic | null {
  if (!workbook || !llave || preguntaLaLlave(workbook, llave)) return null;
  const sugerido = llave.campo ? ` (nombre sugerido: ${llave.campo})` : "";
  return {
    id: ID_AVISO_LLAVE_DEL_CASO,
    level: "warn",
    title: "Falta la pregunta de la llave del caso",
    detail:
      `Material de campo identifica a cada persona por "${llave.nombre}". Agrega una pregunta con ese dato${sugerido}: ` +
      "con ella Monitoreo empareja cada respuesta con su caso de la base del cliente.",
  };
}
