/**
 * Acomodar (auditoría del editor, E3; prototipo, `vistaAcomodar`): la página sin huecos y en su mismo orden de
 * lectura (`modelo/rejilla.ts`, `empacar`), con el mínimo de ancho de cada tipo de la tabla de capacidad. Se ve antes
 * de aplicarse y se aplica en un solo paso de deshacer.
 *
 * Puro: lo prueba `modeloAcomodo.test.ts`.
 */

import { formatoConteoDe } from "../../../../../lib/formatoNumero";
import { tamanoMinimo } from "../../modelo/capacidadDeTipos";
import { posicionesIguales } from "../../modelo/operaciones";
import { empacar, filasOcupadas } from "../../modelo/rejilla";
import type { Bloque } from "../../modelo/tipos";

export type Acomodo = { bloques: Bloque[]; filasAntes: number; filasDespues: number };

/** La página acomodada; `null` si ya lo estaba. */
export function acomodoDe(bloques: readonly Bloque[]): Acomodo | null {
  if (!bloques.length) return null;
  const nuevo = empacar(bloques, (b) => tamanoMinimo(b.tipo).ancho);
  if (posicionesIguales(nuevo, bloques)) return null;
  return { bloques: nuevo, filasAntes: filasOcupadas(bloques), filasDespues: filasOcupadas(nuevo) };
}

/** La línea de la vista previa: cuánto cambia el largo de la página. */
export function textoDelAcomodo({ filasAntes, filasDespues }: Pick<Acomodo, "filasAntes" | "filasDespues">): string {
  const filas = (n: number) => formatoConteoDe(n, "fila");
  if (filasDespues < filasAntes) return `La página baja de ${filasAntes} a ${filas(filasDespues)}`;
  if (filasDespues > filasAntes) return `La página sube de ${filasAntes} a ${filas(filasDespues)}`;
  return `La página sigue en ${filas(filasDespues)}`;
}
