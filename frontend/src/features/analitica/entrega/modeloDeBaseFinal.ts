// Entrega › Base final, sin React: qué dice la nota del archivo SAV según lo que
// se sabe del motor que escribe el SAV, y la búsqueda y el tipo de cada variable
// en la lectura para SPSS. Mientras la lectura no vuelve, la nota no afirma nada.

import type { BasesMetadataVariable, BasesSavWriterInfo, MeasureSpss } from "../../../api/analitica";
import { tipoDeVariable, type TipoDeVariable } from "../datos/modeloDeVariables";

export type LecturaDeMetadatos =
  | { estado: "leyendo" }
  | { estado: "error"; detalle: string }
  | { estado: "listo"; variables: BasesMetadataVariable[]; writer: BasesSavWriterInfo | null };

export const NOTA_SAV_COMPROBANDO = "Comprobando si las etiquetas y el tipo de medida pueden ir dentro del archivo.";
export const NOTA_SAV_EMBEBIDO = "Las etiquetas de variables y respuestas y el tipo de medida van dentro del archivo.";
export const NOTA_SAV_SIN_MOTOR =
  "En este equipo las etiquetas y el tipo de medida no pueden ir dentro del archivo: incluye el respaldo para SPSS.";
export const NOTA_SAV_SIN_LECTURA =
  "No se pudo comprobar si las etiquetas van dentro del archivo: incluye el respaldo para SPSS.";

/** Las etiquetas van dentro del SAV solo con el escritor que las guarda y sin falla. */
export function savConEtiquetasDentro(writer: BasesSavWriterInfo | null): boolean {
  return writer?.engine === "pyreadstat" && writer.ok !== false;
}

/**
 * La nota del archivo SAV. Mientras se averigua, "Comprobando"; nunca una
 * afirmación que aún no se sabe. El mensaje del motor se muestra solo si no
 * habla del respaldo, que ya tiene su interruptor debajo.
 */
export function notaDelSav(lectura: LecturaDeMetadatos): string {
  if (lectura.estado === "leyendo") return NOTA_SAV_COMPROBANDO;
  if (lectura.estado === "error") return NOTA_SAV_SIN_LECTURA;
  if (savConEtiquetasDentro(lectura.writer)) return NOTA_SAV_EMBEBIDO;
  const mensaje = (lectura.writer?.message ?? "").trim();
  if (mensaje && !/fallback|\.sps|pyreadstat|haven|python/i.test(mensaje)) return mensaje;
  return NOTA_SAV_SIN_MOTOR;
}

export const MEDIDAS_SPSS: readonly { valor: MeasureSpss; rotulo: string }[] = [
  { valor: "nominal", rotulo: "Nominal" },
  { valor: "ordinal", rotulo: "Ordinal" },
  { valor: "scale", rotulo: "Escala" },
];

export function rotuloDeMedida(medida: MeasureSpss): string {
  return MEDIDAS_SPSS.find((m) => m.valor === medida)?.rotulo ?? medida;
}

/** El tipo con el nombre que ve el analista ("Calculada", "Única"), no el del XLSForm. */
export function tipoDeLaVariable(variable: Pick<BasesMetadataVariable, "tipo_xlsform">): TipoDeVariable {
  return tipoDeVariable({ tipo_xlsform: variable.tipo_xlsform ?? "", dummy_parent: null });
}

function sinTildes(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/** Busca por nombre, etiqueta o tipo visible, sin distinguir tildes ni mayúsculas. */
export function variablesQueCoinciden(variables: readonly BasesMetadataVariable[], consulta: string): BasesMetadataVariable[] {
  const q = sinTildes(consulta);
  if (!q) return [...variables];
  return variables.filter((v) =>
    sinTildes(v.name).includes(q) || sinTildes(v.label ?? "").includes(q) || sinTildes(tipoDeLaVariable(v).nombre).includes(q));
}
