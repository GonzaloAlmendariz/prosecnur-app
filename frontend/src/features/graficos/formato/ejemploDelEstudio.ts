// Los datos con que se dibujan las láminas de ejemplo del formato (tarjeta, piezas, selector de tipo): los del estudio
// cuando existen, nunca inventados. Decisión del 2026-12-02 (criterio de no inventar datos): el n de la base, el título
// y las categorías de una pregunta real con sus porcentajes; sin datos, barras sin cifras ni rótulos. Puro, sin React.

export type BarraEjemplo = { etiqueta: string; pct: number };

export type EjemploLamina = {
  /** Título de la portada: el del informe o el del estudio. */
  portada?: string;
  /** Título de la primera sección del informe. */
  seccion?: string;
  /** Una pregunta categórica real: su enunciado, su n y sus categorías con el porcentaje de cada una. */
  pregunta?: { titulo: string; n: number; barras: BarraEjemplo[] };
  /** El enunciado de una pregunta del informe cuando todavía no hay sus conteos (Plantillas lo lee del cuestionario). */
  tituloPregunta?: string;
  /** Una pregunta de dos opciones real, para "Sí y No". */
  dicotomica?: { titulo: string; n: number; barras: BarraEjemplo[] };
};

export type ConteoEjemplo = { etiqueta: string; n: number };

/** Las categorías con su porcentaje sobre el total que respondió; null si no hay casos. */
export function barrasDesdeConteos(conteos: readonly ConteoEjemplo[]): { n: number; barras: BarraEjemplo[] } | null {
  const validos = conteos.filter((c) => Number.isFinite(c.n) && c.n >= 0 && c.etiqueta.trim());
  const n = validos.reduce((s, c) => s + c.n, 0);
  if (n <= 0) return null;
  return { n, barras: validos.map((c) => ({ etiqueta: c.etiqueta.trim(), pct: (100 * c.n) / n })) };
}

/** Las referencias candidatas, en orden: las preguntas del informe primero; después, las variables con opciones. */
export function candidatasDeEjemplo(
  refsDelInforme: readonly string[],
  variables: ReadonlyArray<{ name: string; source?: string; tipo?: string; choices?: readonly unknown[]; graphable?: boolean; data_available?: boolean }>,
  max = 12,
): string[] {
  const deVariables = variables
    .filter((v) => esDeUnaRespuesta(v.tipo) && v.graphable !== false && v.data_available !== false && (v.choices?.length ?? 0) >= 2 && (v.choices?.length ?? 0) <= 8)
    // Con varias bases la pregunta se nombra con la suya ("base$pregunta"), como en el plan.
    .map((v) => (v.source ? `${v.source}$${v.name}` : v.name));
  return [...new Set([...refsDelInforme, ...deVariables])].slice(0, max);
}

/**
 * Sólo una pregunta de UNA respuesta sirve de ejemplo: en una de opción múltiple la suma de los conteos son menciones,
 * no personas, y el porcentaje sobre esa suma no es el que sale en el informe.
 */
export function esDeUnaRespuesta(tipo: string | undefined): boolean {
  return !/multiple|multi/i.test(tipo ?? "");
}
