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
import { cerrarHuecos, empacar, filasOcupadas, subir } from "../../modelo/rejilla";
import type { Bloque } from "../../modelo/tipos";

/** `agrandados`: los bloques que suben a su tamaño mínimo; son los que pueden alargar la página. */
export type Acomodo = { bloques: Bloque[]; filasAntes: number; filasDespues: number; agrandados: number };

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
  const altos = bloques.map(conAltoMinimo);
  const enFilas = empacar(altos, (b) => minimoDelBloque(b).ancho);
  // Llenar filas parte lo apilado junto a un bloque alto y puede alargar la página (la práctica de la Sesión 5 pasaba de
  // 18 a 23 filas, con la dona estirada a 11). Si subir cada bloque y cerrar los huecos de al lado queda más corto, y
  // todos los bloques ya tienen su ancho mínimo, se acomoda así.
  const anchosBien = altos.every((b) => b.posicion.ancho >= minimoDelBloque(b).ancho);
  const subidos = anchosBien ? cerrarHuecos(subir(altos)) : null;
  const nuevo = subidos && filasOcupadas(subidos) < filasOcupadas(enFilas) ? subidos : enFilas;
  if (posicionesIguales(nuevo, bloques)) return null;
  // Los que estaban bajo su mínimo; `empacar` también ensancha otros para cerrar huecos, y esos no alargan la página.
  const agrandados = bloques.filter((b) => {
    const m = minimoDelBloque(b);
    return b.posicion.ancho < m.ancho || b.posicion.alto < m.alto;
  }).length;
  return { bloques: nuevo, filasAntes: filasOcupadas(bloques), filasDespues: filasOcupadas(nuevo), agrandados };
}

/**
 * La línea de la vista previa: cuánto cambia el largo de la página. Si crece, dice la causa: sin ella, "Acomodar" (que
 * promete quitar huecos) alargaba la página sin explicar por qué.
 */
export function textoDelAcomodo({ filasAntes, filasDespues, agrandados = 0 }: Pick<Acomodo, "filasAntes" | "filasDespues"> & { agrandados?: number }): string {
  const filas = (n: number) => formatoConteoDe(n, "fila");
  if (filasDespues < filasAntes) return `La página baja de ${filasAntes} a ${filas(filasDespues)}`;
  if (filasDespues > filasAntes) {
    const causa = agrandados === 1 ? ": 1 bloque sube a su tamaño mínimo" : agrandados > 1 ? `: ${agrandados} bloques suben a su tamaño mínimo` : "";
    return `La página sube de ${filasAntes} a ${filas(filasDespues)}${causa}`;
  }
  return `La página sigue en ${filas(filasDespues)}`;
}
