import { usePlannerModos } from "../../../../estudio/usePlannerModos";

/**
 * ¿El estudio territorial es por cuotas (ADR 0125 §2: zona con cuotas por celda, sin UMP)? Lo fija la Ficha del
 * estudio, no el corte. N30 de la auditoría estética: en ese envío las piezas de UMP (titulares, reemplazos, rol
 * "UMP / manzana", columnas de UMP) no aplican y no se marcan como ausentes ni se pintan en cero.
 */
export function useEnvioPorCuotas(): boolean {
  const { modos } = usePlannerModos();
  return modos?.hojasRuta.modo === "cuotas";
}

/** Los roles del mapeo que no aplican en un envío por cuotas. */
export const ROLES_SIN_CUOTAS: ReadonlySet<string> = new Set(["ump_var"]);
