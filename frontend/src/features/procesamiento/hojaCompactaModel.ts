import type { ProcessingSheetColumn } from "../../api/client";

/**
 * Lógica pura de la hoja de respuestas (Carga › Respuestas, C-03 y C-04):
 * qué segunda línea lleva la cabecera, qué columnas encuentra "Ir a columna"
 * y cuánto desplazar la grilla para dejar a la vista la columna elegida.
 */

type ColumnaConNombre = Pick<ProcessingSheetColumn, "key" | "label">;

function plano(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

/** El nombre que se lee en la cabecera: la etiqueta o, sin etiqueta, el código. */
export function nombreDeColumna(columna: ColumnaConNombre): string {
  const etiqueta = (columna.label ?? "").trim();
  return etiqueta || columna.key;
}

/**
 * El código bajo la etiqueta, o `null` cuando la etiqueta ya es el código
 * (`gps_inicio` sobre `gps_inicio`): una cabecera no dice dos veces lo mismo.
 */
export function codigoBajoEtiqueta(columna: ColumnaConNombre): string | null {
  const etiqueta = (columna.label ?? "").trim();
  if (!etiqueta) return null;
  return plano(etiqueta) === plano(columna.key) ? null : columna.key;
}

/**
 * Columnas que casan con lo escrito, por código o por etiqueta, sin distinguir
 * tildes ni mayúsculas. Primero las que empiezan por lo escrito (el código
 * `p3` antes que `p30`), después las que lo contienen; dentro de cada grupo,
 * el orden de la hoja. Sin consulta, todas en el orden de la hoja.
 */
export function buscarColumnas<T extends ColumnaConNombre>(columnas: readonly T[], consulta: string): T[] {
  const q = plano(consulta);
  if (!q) return [...columnas];
  const exactas: T[] = [];
  const alInicio: T[] = [];
  const dentro: T[] = [];
  for (const columna of columnas) {
    const codigo = plano(columna.key);
    const etiqueta = plano(columna.label ?? "");
    if (codigo === q) exactas.push(columna);
    else if (codigo.startsWith(q) || etiqueta.startsWith(q)) alInicio.push(columna);
    else if (codigo.includes(q) || etiqueta.includes(q)) dentro.push(columna);
  }
  return [...exactas, ...alInicio, ...dentro];
}

/**
 * El `scrollLeft` que deja entera a la vista una columna de la grilla. La
 * columna de número de fila está fija a la izquierda (`anchoFijo`): la elegida
 * queda justo a su derecha. Si ya se ve entera, no se mueve nada.
 */
export function desplazamientoHastaColumna({
  izquierda,
  ancho,
  anchoVisible,
  anchoFijo,
  actual,
  maximo,
}: {
  /** `offsetLeft` de la cabecera de la columna dentro de la grilla. */
  izquierda: number;
  ancho: number;
  /** `clientWidth` del contenedor que desplaza. */
  anchoVisible: number;
  /** Ancho de la columna fija de número de fila. */
  anchoFijo: number;
  /** `scrollLeft` actual. */
  actual: number;
  /** `scrollWidth - clientWidth`. */
  maximo: number;
}): number {
  const desde = actual + anchoFijo;
  const hasta = actual + anchoVisible;
  if (izquierda >= desde && izquierda + ancho <= hasta) return actual;
  const destino = izquierda - anchoFijo;
  return Math.max(0, Math.min(Math.max(0, maximo), destino));
}
