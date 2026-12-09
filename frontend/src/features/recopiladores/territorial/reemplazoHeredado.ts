// ADR 0149, regla 5: un reemplazo hereda al encuestador de su titular. La tabla de Unidades dejaba en
// blanco el encuestador y el estado en campo de cada reemplazo, también cuando campo ya había marcado la
// titular como "Reemplazada" y el reemplazo era la manzana en uso. Este modelo resuelve las dos celdas.
import type { UnidadTerritorial } from "../../../api/materialTerritorial";

/** El encuestador de una fila y si viene de la titular (heredado) o de la asignación de la propia manzana. */
export type EncuestadorDeFila = { texto: string; heredado: boolean } | null;

/**
 * Encuestador de una UMP: el asignado a ella; si es un reemplazo sin asignación propia, el de su titular.
 * Una titular sin asignar devuelve `null` (la celda dice "Sin asignar").
 */
export function encuestadorDeFila(
  u: Pick<UnidadTerritorial, "unit_id" | "role" | "titular_id">,
  encuestadorDe: ReadonlyMap<string, string>,
): EncuestadorDeFila {
  const propio = encuestadorDe.get(u.unit_id);
  if (propio) return { texto: propio, heredado: false };
  if (u.role !== "reemplazo" || !u.titular_id) return null;
  const deLaTitular = encuestadorDe.get(u.titular_id);
  return deLaTitular ? { texto: deLaTitular, heredado: true } : null;
}

/**
 * Estado en campo de una UMP: el declarado. Un reemplazo sin estado propio cuya titular campo marcó
 * "Reemplazada" se trabaja en su lugar: la celda dice a cuál reemplaza.
 */
export function estadoEnCampoDeFila(
  u: Pick<UnidadTerritorial, "unit_id" | "role" | "titular_id">,
  estadoDeCampo: ReadonlyMap<string, string>,
  rotuloDe: (unitId: string) => string | undefined,
): { texto: string; heredado: boolean } | null {
  const propio = estadoDeCampo.get(u.unit_id);
  if (propio) return { texto: propio, heredado: false };
  if (u.role !== "reemplazo" || !u.titular_id) return null;
  if ((estadoDeCampo.get(u.titular_id) ?? "").toLocaleLowerCase("es-PE") !== "reemplazada") return null;
  const titular = rotuloDe(u.titular_id) ?? u.titular_id;
  return { texto: `Reemplaza a ${titular}`, heredado: true };
}
