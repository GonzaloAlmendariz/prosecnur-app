/**
 * Clave de facultad con la misma normalización que el motor: sin acentos, sin
 * mayúsculas, sin espacios de más. La usan la tarjeta de facultades que
 * participan y la frescura del marco (shared/frame.ts), que compara las
 * facultades excluidas al construir con las vigentes.
 */
export function claveFacultad(valor: string): string {
  return valor
    .toUpperCase()
    .replace(/[ÁÀÂÄ]/g, "A")
    .replace(/[ÉÈÊË]/g, "E")
    .replace(/[ÍÌÎÏ]/g, "I")
    .replace(/[ÓÒÔÖ]/g, "O")
    .replace(/[ÚÙÛÜ]/g, "U")
    .replace(/Ñ/g, "N")
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();
}
