// La palabra de la cifra de Explorar (X8, decisión de Gonzalo, 2026-11-14). La
// lista cuenta las variables de la base, también las de control como la hora de
// inicio, no las preguntas del formulario que cuenta Carga: la cabecera de la
// pestaña y el panel de la lista dicen "variables" sobre la misma cifra. Puro.

/** "variable" o "variables" según la cifra; sin cifra, el plural. */
export function rotuloDeVariables(n: number | null): "variable" | "variables" {
  return n === 1 ? "variable" : "variables";
}

/** El título del panel de la lista; con un grupo repetido elegido, su nombre. */
export function tituloDeLaLista(grupoRepetido: string | null): string {
  return grupoRepetido ? `Variables de ${grupoRepetido}` : "Variables";
}
