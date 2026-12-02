/**
 * ADR 0157: un grupo que se repite es una tabla dependiente de su encuesta, no una base.
 *
 * El backend decide la pertenencia (`rol` de cada base y `n_bases_principales`); el frontend solo lo lee.
 * `n_bases` sigue contando entradas guardadas y no debe usarse para decir cuántas encuestas hay.
 */
import type { EstudioBase, EstudioPayload } from "../api/estudio";

type ConRol = Pick<EstudioBase, "rol"> | null | undefined;

export function esTablaDependiente(base: ConRol): boolean {
  return base?.rol === "tabla_dependiente";
}

/**
 * Bases del estudio, sin las tablas dependientes salvo que se pidan. Conserva el orden del payload. `incluir`
 * conserva una tabla concreta: la base activa, cuando quedó en una tabla (un proyecto anterior, o elegida en otra
 * sección), tiene que verse y poder cambiarse.
 */
export function entradasDeBases(
  estudio: Pick<EstudioPayload, "bases"> | null | undefined,
  opciones: { conTablas?: boolean; incluir?: string | null } = {},
): [string, EstudioBase][] {
  const entradas = Object.entries(estudio?.bases ?? {});
  if (opciones.conTablas) return entradas;
  return entradas.filter(([nombre, b]) => !esTablaDependiente(b) || nombre === opciones.incluir);
}

/** Cuántas encuestas tiene el estudio, desde su payload. */
export function nBasesPrincipalesDeEstudio(
  estudio: Pick<EstudioPayload, "bases" | "n_bases" | "n_bases_principales"> | null | undefined,
): number {
  if (!estudio) return 0;
  if (typeof estudio.n_bases_principales === "number") return estudio.n_bases_principales;
  return entradasDeBases(estudio).length;
}

/** Cuántas encuestas tiene el estudio, desde el estado de sesión. */
export function nBasesPrincipalesDeEstado(
  state: { n_bases?: number | null; n_bases_principales?: number | null } | null | undefined,
): number {
  if (!state) return 0;
  if (typeof state.n_bases_principales === "number") return state.n_bases_principales;
  return state.n_bases ?? 0;
}
