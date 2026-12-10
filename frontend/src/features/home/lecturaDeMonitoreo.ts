import type { ProjectOverview } from "../../api/client";

/**
 * La lectura de avance de la tarjeta de Monitoreo (L20, Meta B): la cifra con
 * su base y, mientras el tablero se regenera, el estado en lugar de la cifra.
 *
 * `regenerando` lo publica `.overview_monitoreo_facts` (`api/R/project_overview.R`)
 * mientras la cifra sea la heredada del corte anterior tras un sync; se apaga
 * cuando Monitoreo recalcula la familia. Es opcional porque un backend anterior
 * no lo manda. Ver `docs/qa/revamp-monitoreo/plan-metab-insignia.md`.
 */

export type HechosDeMonitoreo = ProjectOverview["facts"]["monitoreo"] & {
  /** El tablero se está regenerando: la cifra guardada es la del corte anterior. */
  regenerando?: boolean;
  /**
   * Casos por revisar con la definición de la insignia de Control del modo.
   * Opcional: hasta que el backend lo publique, las familias de efectividad no
   * tienen una cifra de alertas que cuadre con ninguna vista de Monitoreo.
   */
  por_revisar?: number;
  /**
   * Lo que falta para cumplir las metas por grupo (región, distrito, público),
   * sumado sin compensar: el excedente de un grupo no cubre a otro. Es la cifra
   * de la cabecera de Monitoreo y de Avance. Opcional: el overview todavía no
   * la publica, y meta menos efectivas NO es esa cifra (174 contra 176 en el
   * demo telefónico).
   */
  faltan?: number;
};

/** Familias cuyo avance es efectivas sobre universo (acreditación y telefónico). */
const FAMILIAS_DE_EFECTIVIDAD = new Set(["acreditacion", "telefonico"]);

/**
 * Los casos por revisar que la tarjeta puede publicar.
 *
 * En acreditación y telefónico `alerts` es el conteo de filas del tablero
 * genérico (`dashboard$kpis$inconsistencies`), que el propio modelo de
 * efectividad descarta: medido en el demo telefónico, 1,671 sobre un universo de
 * 1,401, contra 14 en la insignia de Control y 618 casos en Avisos. Sin
 * `por_revisar` esas familias no publican cifra. Territorial y cursos-horario
 * conservan `alerts`, que ya sale de su propio modelo.
 */
export function casosPorRevisar(hechos: HechosDeMonitoreo): number {
  if (typeof hechos.por_revisar === "number" && Number.isFinite(hechos.por_revisar)) {
    return Math.max(0, hechos.por_revisar);
  }
  if (FAMILIAS_DE_EFECTIVIDAD.has(hechos.family)) return 0;
  return Number.isFinite(hechos.alerts) ? Math.max(0, hechos.alerts) : 0;
}

/**
 * El porcentaje de avance que se publica: entero y derivado del mismo par que
 * escribe la sub-línea (efectivas sobre meta), con aritmética exacta. Evita dos
 * redondeos para la misma cifra: 226 de 400 es 56.5 y se publica 57 %.
 * `(parte * 100) / total` y no `(parte / total) * 100`, que en coma flotante da
 * 56.49999 y redondea a 56.
 */
export function avanceEntero(hechos: HechosDeMonitoreo): number | null {
  if (hechos.target > 0 && hechos.valid >= 0) return Math.round((hechos.valid * 100) / hechos.target);
  if (hechos.avance_pct >= 0) return Math.round(hechos.avance_pct);
  return null;
}

/**
 * Territorial con corte guardado y sin su lectura: el backend todavía no
 * calculó los KPIs del corte (los escribe al abrir Monitoreo), así que
 * respuestas, efectivas y meta llegan en cero. Un territorial con KPIs siempre
 * trae la meta de su ruta; los tres ceros juntos no son un campo vacío, son una
 * lectura que falta, y la tarjeta no la publica como cero (verde por ausencia).
 */
export function corteSinLeer(hechos: HechosDeMonitoreo): boolean {
  return hechos.family === "territorial" &&
    hechos.has_snapshot &&
    hechos.target === 0 &&
    hechos.valid === 0 &&
    hechos.collected === 0;
}

/** El mismo formato que `formatCount` de la tarjeta: «2,296». */
function cuenta(valor: number): string {
  return Number.isFinite(valor) ? Math.max(0, valor).toLocaleString("es-PE") : "Sin dato";
}

/** «423 de 400 efectivas» cuando hay meta y «188 efectivas de 519» si sólo hay universo. */
export function baseDelAvance(hechos: HechosDeMonitoreo): string {
  const valid = hechos.valid_label || "válidos";
  if (hechos.target > 0) return `${cuenta(hechos.valid)} de ${cuenta(hechos.target)} ${valid}`;
  if (hechos.collected > 0) return `${cuenta(hechos.valid)} ${valid} de ${cuenta(hechos.collected)}`;
  return "";
}

/** Lo que falta sin compensar, si el overview lo publica. */
function faltanPublicado(hechos: HechosDeMonitoreo): number | null {
  return typeof hechos.faltan === "number" && Number.isFinite(hechos.faltan) ? Math.max(0, hechos.faltan) : null;
}

/**
 * La sub-línea: la base y, después, si se cumplió o cuánto falta. Una sola
 * frase con coma, sin encadenar con «·».
 *
 * Cuánto falta tiene una sola definición en la app: la suma por grupo sin
 * compensar, la de la cabecera de Monitoreo y de Avance. El total menos la
 * meta no es esa cifra (con una región por encima de su meta, dice de menos),
 * así que sin `faltan` publicado la línea dice solo la base. Por lo mismo,
 * "meta cumplida" exige que no falte nada en ningún grupo: con grupos, que
 * todos estén cumplidos.
 */
export function lineaDelAvance(hechos: HechosDeMonitoreo): string {
  const base = baseDelAvance(hechos);
  if (!base) return "";
  if (!(hechos.target > 0)) return base;
  const faltan = faltanPublicado(hechos);
  if (faltan != null) {
    if (faltan === 0) return `${base}, meta cumplida`;
    // Con el total por encima de la meta, "faltan" solo se entiende dicho dónde.
    return hechos.valid >= hechos.target
      ? `${base}, faltan ${cuenta(faltan)} en los ${hechos.family === "acreditacion" ? "públicos" : "grupos"} rezagados`
      : `${base}, faltan ${cuenta(faltan)}`;
  }
  const grupos = hechos.actors_count ?? 0;
  const todosCumplidos = grupos <= 1 || (hechos.actors_done ?? 0) >= grupos;
  return hechos.valid >= hechos.target && todosCumplidos ? `${base}, meta cumplida` : base;
}

/**
 * El que va último, si de verdad está rezagado respecto del conjunto. Un actor
 * que ya cumplió su meta no está rezagado aunque el agregado vaya más arriba.
 */
export function rezagado(hechos: HechosDeMonitoreo): string {
  const { actors_count: actores, lagging_actor: actor, lagging_pct: pct } = hechos;
  if (!actores || actores <= 1 || !actor || typeof pct !== "number" || pct < 0 || pct >= 100) return "";
  if (!(pct < hechos.avance_pct)) return "";
  return `${actor} al ${Math.round(pct)}%`;
}

export function estaRegenerando(hechos: HechosDeMonitoreo): boolean {
  return hechos.regenerando === true;
}
