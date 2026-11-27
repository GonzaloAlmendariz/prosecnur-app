/**
 * Acomodar (auditoría del editor, E3; prototipo, `vistaAcomodar`): la página sin huecos y en su mismo orden de
 * lectura (`modelo/rejilla.ts`, `empacar`), con el tamaño mínimo de cada bloque en la tabla de capacidad: el de su
 * tipo (`tamanoMinimo`) o, si es un gráfico de resumen, el de ese resumen (`CAPACIDAD_DE_RESUMENES`). El ancho y el alto
 * suben hasta ese mínimo, así que ningún bloque queda bajo su límite después de aplicar. Se ve antes de aplicarse y se
 * aplica en un solo paso de deshacer.
 *
 * Puro: lo prueba `modeloAcomodo.test.ts`.
 */

import { formatoConteoDe } from "../../../../../lib/formatoNumero";
import { CAPACIDAD_DE_RESUMENES, tamanoMinimoDelBloque, type Celda } from "../../modelo/capacidadDeTipos";
import { resumenDe } from "../../modelo/catalogo";
import { posicionesIguales } from "../../modelo/operaciones";
import { empacar, filasOcupadas } from "../../modelo/rejilla";
import type { Bloque } from "../../modelo/tipos";

export type Acomodo = { bloques: Bloque[]; filasAntes: number; filasDespues: number };

/** El tamaño mínimo del bloque en la rejilla: el de su gráfico de resumen si lo es, si no el de su tipo (un título de sección, una fila). */
export function minimoDelBloque(b: Bloque): Celda {
  const resumen = resumenDe(b);
  if (!resumen) return tamanoMinimoDelBloque(b);
  const c = CAPACIDAD_DE_RESUMENES[resumen];
  return { ancho: c.minAncho, alto: c.minAlto };
}

/** El bloque con su alto subido hasta el mínimo; el ancho lo sube `empacar`. */
function conAltoMinimo(b: Bloque): Bloque {
  const alto = minimoDelBloque(b).alto;
  return b.posicion.alto >= alto ? b : { ...b, posicion: { ...b.posicion, alto } };
}

/** La página acomodada; `null` si ya lo estaba. */
export function acomodoDe(bloques: readonly Bloque[]): Acomodo | null {
  if (!bloques.length) return null;
  const nuevo = empacar(bloques.map(conAltoMinimo), (b) => minimoDelBloque(b).ancho);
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
