import type { AccionDeManzana } from "../avance/manzanaEnUsoModelo";
import type { ManzanaEnUsoDeFila } from "../avance/umpsModel";

/**
 * El aviso de coordinación de la ficha de la UMP, leído a la defensiva. La
 * ficha se pinta mientras llegan dos cortes (Avance y Validación) y una
 * manzana en uso de un corte viejo o a medio armar puede traer `avisos` o
 * `acciones` sin definir: la QA vio un `TypeError` leyendo `length` en
 * `FichaDelRecorrido`. Aquí se normaliza y la ficha sólo lee el resultado.
 *
 * Devuelve `null` si no hay nada que decir o ninguna acción que ofrecer.
 */
export type AvisoDeCoordinacion = { texto: string; acciones: AccionDeManzana[]; umpId: string };

export function avisoDeCoordinacion(uso: Partial<ManzanaEnUsoDeFila> | null | undefined): AvisoDeCoordinacion | null {
  if (!uso) return null;
  const avisos = Array.isArray(uso.avisos) ? uso.avisos.filter((aviso): aviso is string => typeof aviso === "string" && aviso.trim() !== "") : [];
  const acciones = Array.isArray(uso.acciones) ? uso.acciones.filter((accion): accion is AccionDeManzana => Boolean(accion && accion.clave && accion.rotulo)) : [];
  const consulta = typeof uso.consulta === "string" ? uso.consulta.trim() : "";
  const texto = consulta || avisos[0] || "";
  if (!texto || !acciones.length) return null;
  return { texto, acciones, umpId: String(uso.umpId ?? "") };
}

/** Una lista que puede llegar sin definir, como lista. */
export function lista<T>(valor: readonly T[] | null | undefined): readonly T[] {
  return Array.isArray(valor) ? valor : [];
}
