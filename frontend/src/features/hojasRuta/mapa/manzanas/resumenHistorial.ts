/**
 * El resumen del historial de ruteos plegado: cuántas selecciones hay y si uno es la muestra en uso.
 * Con una muestra vigente que no quedó en el historial (un proyecto armado antes del historial o
 * importado), "Sin selecciones todavía" contradecía al inspector que dice "100 UMP seleccionadas".
 */
export const resumenHistorial = (n: number, hayEnUso: boolean, hayMuestra = false) =>
  n === 0 ? (hayMuestra ? "Sin selecciones anteriores" : "Sin selecciones todavía") : `${n} ${n === 1 ? "selección" : "selecciones"}${hayEnUso ? (n === 1 ? ", en uso" : ", una en uso") : ", ninguna en uso"}`;

/**
 * La etiqueta de un ruteo viene del motor cosida con punto medio (U+00B7) entre fecha, N y
 * manzanas, y así quedó guardada en los ruteos viejos: en pantalla se separa con comas (contrato P3).
 */
export const etiquetaRuteo = (label: string) => label.split(/\s*\u00b7\s*/).filter(Boolean).join(", ");
