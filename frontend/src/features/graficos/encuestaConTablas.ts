// ADR 0157: un grupo que se repite es una tabla de su encuesta, no otra base. En Gráficos, con la encuesta elegida,
// las preguntas de sus tablas se listan con las suyas (en su sección, marcadas) y la tabla no aparece como otra
// pestaña de "Bases disponibles". La referencia de una pregunta de la tabla sigue llevando su fuente
// (`rep_servicios$srv_trato`), que es la que el motor lee.
import type { VarInfo } from "../../api/client";
import type { RelacionBases } from "./relacionBases";

type Fuente = { name: string; variables: VarInfo[] };

export type VarDeEncuesta = VarInfo & {
  /** Fuente de la que el motor lee la pregunta. */
  fuente: string;
  /** La pregunta es de un grupo que se repite: sus cifras cuentan registros. */
  deTabla: boolean;
};

/** Las fuentes que se ofrecen como bases: sin las tablas de un grupo que se repite. Si solo quedan tablas, todas. */
export function fuentesSinTablas<T extends { name: string }>(fuentes: readonly T[], relacion: RelacionBases | null | undefined): T[] {
  const principales = fuentes.filter((f) => !relacion?.padreDe?.[f.name]);
  return principales.length ? principales : [...fuentes];
}

/** La encuesta que contiene a una fuente: ella misma, o la madre de su tabla. */
export function encuestaDeFuente(fuente: string | null | undefined, relacion: RelacionBases | null | undefined): string | null {
  if (!fuente) return null;
  let actual = fuente;
  for (let paso = 0; paso < 8; paso++) {
    const madre = relacion?.padreDe?.[actual];
    if (!madre) return actual;
    actual = madre;
  }
  return actual;
}

/**
 * Las preguntas de una encuesta con las de sus tablas, cada una con su fuente. Una pregunta de la tabla va en su
 * sección: después de la última pregunta de la encuesta con la misma sección; si ninguna la comparte, al final.
 */
export function variablesDeEncuesta(fuentes: readonly Fuente[], relacion: RelacionBases | null | undefined, encuesta: string): VarDeEncuesta[] {
  const propia = fuentes.find((f) => f.name === encuesta);
  const out: VarDeEncuesta[] = (propia?.variables ?? []).map((v) => ({ ...v, fuente: encuesta, deTabla: false }));
  // En XLSForm un nombre es único en todo el formulario. Si la encuesta ya lista ese nombre:
  // - sin datos, es la pregunta del grupo tal como la declara el instrumento: la fila de la tabla toma su lugar;
  // - con datos, la columna de la tabla es una copia heredada del encuestado (`testreal`) y no se lista dos veces.
  for (const f of fuentes) {
    if (f.name === encuesta || encuestaDeFuente(f.name, relacion) !== encuesta) continue;
    for (const v of f.variables) {
      const item: VarDeEncuesta = { ...v, fuente: f.name, deTabla: true };
      const previa = out.findIndex((x) => x.name === v.name);
      if (previa >= 0) {
        const sinDatos = (x: VarInfo) => x.data_available === false || x.n_non_empty === 0;
        if (sinDatos(out[previa]) && !sinDatos(v) && !out[previa].deTabla) out[previa] = item;
        continue;
      }
      let ultima = -1;
      if (v.seccion) out.forEach((x, i) => { if (x.seccion === v.seccion) ultima = i; });
      if (ultima >= 0) out.splice(ultima + 1, 0, item);
      else out.push(item);
    }
  }
  return out;
}

type ConOpciones = { tipo?: string; choices?: { name: string; label: string }[] };

/**
 * El servicio al que está acotada una lámina de un grupo que se repite: su filtro `{ current_code: "acnur" }`, con el
 * nombre que la lista del formulario da a ese código ("ACNUR"). Sin ese filtro, `null`.
 */
export function servicioDeLaLamina(
  args: Record<string, unknown>,
  variables: readonly ConOpciones[],
): { codigo: string; etiqueta: string } | null {
  const filtros = args.filtros;
  if (!filtros || typeof filtros !== "object" || Array.isArray(filtros)) return null;
  const crudo = (filtros as Record<string, unknown>).current_code;
  const codigo = Array.isArray(crudo) ? String(crudo[0] ?? "") : typeof crudo === "string" ? crudo : "";
  if (!codigo) return null;
  // La etiqueta sale de la pregunta de selección cuya lista tiene ese código (la que conduce el roster).
  for (const v of variables) {
    if (!/^select_(one|multiple)/.test(String(v.tipo ?? ""))) continue;
    const opcion = (v.choices ?? []).find((c) => c.name === codigo);
    if (opcion?.label) return { codigo, etiqueta: opcion.label };
  }
  return { codigo, etiqueta: codigo };
}
