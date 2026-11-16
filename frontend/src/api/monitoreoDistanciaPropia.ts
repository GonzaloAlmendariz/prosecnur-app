// monitoreoDistanciaPropia.ts — distancia del GPS de un formulario a la manzana de SU UMP (decisión D2 del Recorrido
// por GPS, Monitoreo territorial, 2026-11-16).
//
// Contrato: columnas que el motor agrega a cada fila de `response_audit` y a la capa `gps_points`
// (`api/R/monitoreo_territorial_distancia_propia.R`):
//   own_block_id                 manzana en uso del formulario (titular o reemplazo).
//   own_block_distance_m         metros del GPS efectivo al borde de esa manzana (0 si cae dentro); NA si no hay.
//   own_block_distance_source    "own_block" | "nearest_fallback".
//   own_block_fallback_reason    "" | sin_gps | sin_ump | sin_geometria.
//   nearest_geo_estado           estado medido contra la manzana más cercana de la muestra.
// `distance_m` y `nearest_block_id` siguen siendo la manzana más cercana de la muestra: un dato aparte.
//
// Regla única (la misma que `monitoreo_territorial_distancia_juzgada()` en R): la distancia que juzga es la propia;
// si el motor cayó a la más cercana (o es un motor anterior a D2), se usa la de la más cercana y se declara el origen.
// Nunca se descarta en silencio.

import type { TerritorialResponseAuditRow } from "./monitoreo";
import { numeroONulo, texto } from "./normalizarR";

export type FilaConDistanciaPropia = TerritorialResponseAuditRow & {
  own_block_id?: string | null;
  own_block_distance_m?: number | string | null;
  own_block_distance_source?: string | null;
  own_block_fallback_reason?: string | null;
  nearest_geo_estado?: string | null;
};

/** "propia": a la manzana de su UMP. "cercana": a la más cercana de la muestra, porque la propia no se pudo medir. */
export type OrigenDeLaDistancia = "propia" | "cercana";

/** Por qué no se midió a la manzana propia. "motor-anterior": el corte no trae las columnas D2. */
export type MotivoSinManzanaPropia = "" | "sin_gps" | "sin_ump" | "sin_geometria" | "motor-anterior";

export type DistanciaPropia = {
  /** Manzana de su UMP (la que se usa para dibujar la línea al borde). */
  idManzanaPropia: string;
  /** La cifra que juzga: propia si existe, si no la de la más cercana. `null` sin GPS. */
  metros: number | null;
  origen: OrigenDeLaDistancia;
  motivo: MotivoSinManzanaPropia;
  /** Manzana de la muestra más cercana al GPS y su distancia (puede ser de otra UMP). */
  manzanaCercanaId: string;
  distanciaCercanaM: number | null;
};

const MOTIVOS: readonly MotivoSinManzanaPropia[] = ["sin_gps", "sin_ump", "sin_geometria"];

export function leerDistanciaPropia(fila: TerritorialResponseAuditRow): DistanciaPropia {
  const conCampos = fila as FilaConDistanciaPropia;
  const cercana = numeroONulo(fila.gps_effective_distance_m) ?? numeroONulo(fila.distance_m);
  const manzanaCercanaId = texto(fila.gps_effective_nearest_block_id) || texto(fila.nearest_block_id);
  const idManzanaPropia = texto(conCampos.own_block_id) || texto(fila.advance_block_id);
  const traeD2 = "own_block_distance_m" in conCampos || "own_block_distance_source" in conCampos;
  const propia = numeroONulo(conCampos.own_block_distance_m);
  if (propia != null) {
    return { idManzanaPropia, metros: propia, origen: "propia", motivo: "", manzanaCercanaId, distanciaCercanaM: cercana };
  }
  const crudo = texto(conCampos.own_block_fallback_reason) as MotivoSinManzanaPropia;
  const motivo: MotivoSinManzanaPropia = !traeD2 ? "motor-anterior" : MOTIVOS.includes(crudo) ? crudo : "sin_geometria";
  return { idManzanaPropia, metros: motivo === "sin_gps" ? null : cercana, origen: "cercana", motivo, manzanaCercanaId, distanciaCercanaM: cercana };
}

/**
 * `own_block_distance_m` de cualquier fila del motor (`review_cases`, `response_audit`, capa GPS), o `null` si el
 * corte no la trae o no se pudo medir. Junto a un motivo medido contra la manzana propia (GPS a más de 300 m, entre
 * 150 y 300 m) solo vale esta cifra: la de la manzana más cercana de la muestra puede ser de otra UMP y contradecir
 * el motivo en la misma fila.
 */
export function metrosALaManzanaPropia(fila: object | null | undefined): number | null {
  if (!fila) return null;
  return numeroONulo((fila as { own_block_distance_m?: unknown }).own_block_distance_m);
}
