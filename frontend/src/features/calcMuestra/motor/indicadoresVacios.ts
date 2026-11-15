// Cifras de la cabecera "Diseño vigente": cuándo un indicador no tiene cifra.
//
// Un indicador vacío ocupa su celda en la misma rejilla que los demás y dice
// "Por calcular". Antes salía a una banda a lo ancho bajo la rejilla (L18) y la
// cabecera cambiaba de geometría según cuántos tuvieran cifra (2026-11-14).

export type IndicadorConValor = { label: string; value: number | null; texto?: string };

export function esIndicadorVacio(indicador: IndicadorConValor): boolean {
  if (indicador.texto?.trim()) return false;
  return indicador.value == null;
}
