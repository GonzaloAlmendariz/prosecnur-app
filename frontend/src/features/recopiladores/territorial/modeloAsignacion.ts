// Asignación UMP → encuestador (decisión I3, «la de Monitoreo»). Lógica pura: se guarda solo lo explícito; un reemplazo
// hereda en el backend el encuestador de su titular.

import type { AsignacionTerritorial } from "../../../api/materialTerritorial";
import type { TableroDeEntrega, UmpDelTablero } from "./modeloTablero";

/** Lo explícito de lo guardado, con la forma que pide el PUT (reemplaza la asignación completa). */
export function cuerpoGuardado(a: AsignacionTerritorial | null): FilaDeAsignacion[] {
  return (a?.asignacion ?? [])
    .filter((f) => f.origen === "explicita" && f.codigo)
    .map((f) => (f.parte === null ? { id_manzana: f.id_manzana, codigo: f.codigo } : { id_manzana: f.id_manzana, codigo: f.codigo, parte: f.parte }));
}

/**
 * El cuerpo del PUT con las UMP o fichas elegidas a nombre de otra persona. El reemplazo que iba con quien las tenía
 * vuelve a heredar de su titular; el que el Excel dio a una tercera persona se queda con ella.
 */
export function cuerpoConPase(
  a: AsignacionTerritorial | null,
  ids: readonly string[],
  codigo: string,
  titularDe: ReadonlyMap<string, string> = new Map(),
): FilaDeAsignacion[] {
  const pasan = new Set(ids);
  const antes = new Map((a?.asignacion ?? []).map((f) => [f.id_manzana, f.codigo]));
  const quedan = cuerpoGuardado(a).filter((f) => {
    if (pasan.has(f.id_manzana)) return false;
    const titular = titularDe.get(f.id_manzana);
    return !(titular && pasan.has(titular) && antes.get(titular) === f.codigo);
  });
  return [...quedan, ...ids.map((id_manzana) => ({ id_manzana, codigo }))];
}

export type PiezaDePase = UmpDelTablero & { grupo: string };

/** Quién tiene piezas hoy, también quien ya no está en la lista de Monitoreo; primero esas personas. */
export function origenesDelPase(tablero: TableroDeEntrega): { codigo: string; nombre: string; fuera: boolean; piezas: PiezaDePase[] }[] {
  const porCodigo = new Map<string, PiezaDePase[]>();
  for (const d of tablero.distritos) for (const u of d.umps) if (u.codigo) porCodigo.set(u.codigo, [...(porCodigo.get(u.codigo) ?? []), { ...u, grupo: d.distrito }]);
  const nombres = new Map(tablero.equipo.map((p) => [p.codigo, p.nombre]));
  return [...porCodigo.entries()]
    .map(([codigo, piezas]) => ({ codigo, nombre: nombres.get(codigo) ?? codigo, fuera: !nombres.has(codigo), piezas }))
    .sort((x, y) => Number(y.fuera) - Number(x.fuera) || x.nombre.localeCompare(y.nombre, "es-PE", { numeric: true }));
}

/** Lo que campo ya cerró no se marca de partida: sus encuestas las hizo quien lo tenía. */
export const porHacer = (u: Pick<UmpDelTablero, "enCampo">): boolean => u.enCampo === null || u.enCampo === "pendiente" || u.enCampo === "en-campo";

/** Por qué no se puede asignar ahora; `null` si se puede. */
export function motivoDeBloqueo(a: AsignacionTerritorial | null): string | null {
  if (!a) return null;
  if (a.sin_fuente) return "La muestra enviada desde Hojas de ruta ya no está: vuelve a enviarla para asignar encuestadores.";
  if (a.stale) return "La muestra cambió en Hojas de ruta desde el envío: reenvíala antes de asignar encuestadores.";
  if (a.code_format === "DNI") return "La lista de encuestadores de Monitoreo identifica por DNI. Para asignar aquí, cárgala en Monitoreo con códigos (P001, P002…).";
  if (!a.equipo.length) return "Aún no hay encuestadores. La lista se carga en Monitoreo › Insumos › Padrón, y de ahí se asignan aquí.";
  return null;
}

/** Una fila del PUT de la asignación; en cuotas, con la parte de la cuota si se declaró. */
export type FilaDeAsignacion = { id_manzana: string; codigo: string; parte?: number };

/**
 * Cuotas (Entrega › Encuestador por zona): el cuerpo entero del PUT con la zona elegida a un solo encuestador, o sin
 * nadie con "". Las demás zonas van como estaban, con su parte: el PUT reemplaza la asignación completa.
 */
export function cuerpoConZona(a: AsignacionTerritorial | null, idZona: string, codigo: string): FilaDeAsignacion[] {
  const otras = cuerpoGuardado(a).filter((f) => f.id_manzana !== idZona);
  return codigo ? [...otras, { id_manzana: idZona, codigo }] : otras;
}

/** El código de la zona si la lleva una sola persona; `null` si la reparten dos o más (se cambia en el Excel). */
export function codigoDeZona(a: AsignacionTerritorial | null, idZona: string): string | null {
  const codigos = new Set((a?.asignacion ?? []).filter((f) => f.id_manzana === idZona && f.codigo).map((f) => f.codigo));
  if (codigos.size > 1) return null;
  return [...codigos][0] ?? "";
}
