// Una lámina cita un indicador como "ind:<id>" (en un informe con varias bases, "base$ind:<id>"), nunca por su nombre
// ni por una columna (ADR 0153 §5). La misma forma que reconoce el motor (`.graficos_es_ref_indicador`,
// api/R/graficos_cifra_indicador.R).

const PATRON = /(^|\$)ind:([A-Za-z0-9_-]+)$/;

/** ¿La referencia cita un indicador? */
export function esRefIndicador(ref: unknown): ref is string {
  return typeof ref === "string" && PATRON.test(ref);
}

/** El id del indicador citado, o null si la ref no cita uno. */
export function idDeRefIndicador(ref: unknown): string | null {
  if (typeof ref !== "string") return null;
  const m = PATRON.exec(ref);
  return m ? m[2] : null;
}

/** La base de la ref ("base$ind:x" da "base"); null si va sin base. */
export function baseDeRefIndicador(ref: unknown): string | null {
  if (!esRefIndicador(ref)) return null;
  const i = ref.indexOf("$");
  return i > 0 ? ref.slice(0, i) : null;
}

/** Arma la ref de un indicador, con su base cuando la lámina la necesita. */
export function refDeIndicador(id: string, base: string | null, conBase: boolean): string {
  return conBase && base ? `${base}$ind:${id}` : `ind:${id}`;
}
