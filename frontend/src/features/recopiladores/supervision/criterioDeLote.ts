// Cómo se lee en Material un lote de supervisión que arma Monitoreo. El criterio llega del
// motor (monitoreo_supervision_lotes.R) con su vocabulario; la supervisión parte siempre del
// barrido telefónico, donde quien llama es el operador.

/** "ronda-1" pasa a "Ronda 1"; un id con otra forma se deja tal cual. */
export function nombreDeLote(loteId: string): string {
  return loteId.replace(/^ronda-/, "Ronda ");
}

/** "10 % de 228 efectivas nuevas, por enumerador con mínimo 1" pasa a "..., por operador con mínimo 1". */
export function criterioDeLote(criterio: string): string {
  return criterio.replace(/\benumerador(es)?\b/g, (_m, plural: string | undefined) => (plural ? "operadores" : "operador"));
}
