// La palabra de la cifra de Explorar (X8, decisión de Gonzalo, 2026-11-14). La
// lista cuenta las variables de la base, también las de control como la hora de
// inicio, no las preguntas del formulario que cuenta Carga: la cabecera de la
// pestaña y el panel de la lista dicen "variables" sobre la misma cifra. Puro.

/** "variable" o "variables" según la cifra; sin cifra, el plural. */
export function rotuloDeVariables(n: number | null): "variable" | "variables" {
  return n === 1 ? "variable" : "variables";
}

/**
 * El título del panel de la lista; con un grupo repetido elegido, su nombre. Desde la encuesta (ADR 0157) la lista
 * trae también las preguntas de la encuesta, y el título lo dice.
 */
export function tituloDeLaLista(grupoRepetido: string | null, conEncuesta = false): string {
  if (!grupoRepetido) return "Variables";
  // Corto: el panel de la lista es angosto y un nombre de servicio largo ("Centro de Emergencia Mujer y Familia
  // (CEM)") la llenaba; el servicio se lee entero en la barra "Servicio analizado", junto a la lista.
  return conEncuesta ? "Encuesta y servicio" : `Variables de ${grupoRepetido}`;
}
