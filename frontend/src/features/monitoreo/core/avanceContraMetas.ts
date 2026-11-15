/**
 * El avance contra metas por grupo (distrito, cuota, público), con una sola
 * fórmula en las filas y en el total (ADR 0079 §6, D4 del checklist de zonas
 * de 2026-11-15):
 *
 * - Avance = efectivas / meta, sin techo. 1283 de 1200 es 107 %, en la fila y
 *   en el total, igual que la cabecera del modo.
 * - Faltan = Σ max(0, meta − efectivas) por grupo, sin compensar: lo que sobra
 *   en un grupo no cubre lo que falta en otro. Es la cifra que avisa que un
 *   grupo sigue bajo su meta aunque el total pase del 100 %.
 * - Un grupo sin meta (nula, 0 o negativa) queda fuera de las sumas del total:
 *   su avance y su faltante son nulos.
 *
 * Es el espejo de `.monitoreo_avance_sin_compensar` (`avance_pct`, `faltan`)
 * en `api/R/monitoreo_avance_sin_compensar.R`. El techo de 100 va solo en el
 * ancho de una barra (`anchoDeBarra`), nunca en la cifra.
 */

export type FilaContraMeta = { efectivas: number; meta: number | null | undefined };

export type AvanceDeFila = {
  efectivas: number;
  meta: number | null;
  /** efectivas / meta × 100, sin techo; nulo sin meta. */
  avancePct: number | null;
  /** max(0, meta − efectivas); nulo sin meta. */
  faltan: number | null;
};

export type AvanceContraMetas = {
  filas: AvanceDeFila[];
  /** Σ efectivas de los grupos con meta, con sus excedentes. */
  efectivas: number;
  /** Σ meta de los grupos con meta; nulo si ninguno la tiene. */
  meta: number | null;
  /** efectivas / meta × 100 del total, sin techo. */
  avancePct: number | null;
  /** Σ faltantes por grupo, sin compensar. */
  faltan: number | null;
  /** Grupos con meta que siguen debajo. */
  gruposBajoMeta: number;
};

function cifra(valor: unknown): number {
  const numero = Number(valor);
  return Number.isFinite(numero) && numero > 0 ? numero : 0;
}

function metaDeclarada(valor: unknown): number | null {
  const numero = Number(valor);
  return valor != null && Number.isFinite(numero) && numero > 0 ? numero : null;
}

export function avanceDeFila(fila: FilaContraMeta): AvanceDeFila {
  const efectivas = cifra(fila.efectivas);
  const meta = metaDeclarada(fila.meta);
  return {
    efectivas,
    meta,
    avancePct: meta != null ? (efectivas / meta) * 100 : null,
    faltan: meta != null ? Math.max(0, meta - efectivas) : null,
  };
}

export function avanceContraMetas(filas: readonly FilaContraMeta[]): AvanceContraMetas {
  const calculadas = filas.map(avanceDeFila);
  const conMeta = calculadas.filter((fila) => fila.meta != null);
  const meta = conMeta.length ? conMeta.reduce((suma, fila) => suma + (fila.meta ?? 0), 0) : null;
  const efectivas = conMeta.reduce((suma, fila) => suma + fila.efectivas, 0);
  return {
    filas: calculadas,
    efectivas,
    meta,
    avancePct: meta != null && meta > 0 ? (efectivas / meta) * 100 : null,
    faltan: conMeta.length ? conMeta.reduce((suma, fila) => suma + (fila.faltan ?? 0), 0) : null,
    gruposBajoMeta: conMeta.filter((fila) => (fila.faltan ?? 0) > 0).length,
  };
}

/** El ancho de una barra de avance, en porcentaje: aquí sí topa en 100. */
export function anchoDeBarra(avancePct: number | null): number {
  return avancePct == null || !Number.isFinite(avancePct) ? 0 : Math.max(0, Math.min(100, avancePct));
}
