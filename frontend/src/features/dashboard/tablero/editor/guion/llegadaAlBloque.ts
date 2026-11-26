/**
 * "Ver en la página" desde Armar (auditoría del editor, K2; sección Dirección: "abre Diseño en esa página con el
 * bloque seleccionado, a la vista y con un pulso"). Recorridos pide la llegada y navega; el bloque de Diseño, al
 * montarse, la toma: se lleva a la vista dentro del lienzo y late una vez (`BloqueEditable`).
 *
 * La dirección lleva la página en `pestana` y el bloque en `foco`, los parámetros de siempre: el enlace abre lo mismo
 * aunque la llegada se pierda (otra ventana, recarga). Es estado de la interfaz, no del documento.
 */

import { create } from "zustand";

import { conNivel } from "../../../../../lib/navegacion/direccion";

type Llegada = { bloque: string; vez: number };

export const useLlegadaAlBloque = create<{ llegada: Llegada | null }>(() => ({ llegada: null }));

let vez = 0;

export function pedirLlegada(bloque: string): void {
  vez += 1;
  useLlegadaAlBloque.setState({ llegada: { bloque, vez } });
}

/** El bloque la toma una sola vez: volver a montarlo no vuelve a latir. */
export function tomarLlegada(bloque: string): boolean {
  const l = useLlegadaAlBloque.getState().llegada;
  if (!l || l.bloque !== bloque) return false;
  useLlegadaAlBloque.setState({ llegada: null });
  return true;
}

/** Diseño con la página y el bloque elegidos: `?seccion=diseno&pestana=<página>&foco=<bloque>`. */
export function direccionDelBloque(pagina: string, bloque: string): string {
  return `/tablero${conNivel(conNivel(conNivel("", "seccion", "diseno"), "pestana", pagina), "foco", bloque)}`;
}

/** Desplazamiento que deja la caja centrada en el área, sin salirse de sus extremos. */
export function desplazamientoParaCentrar(area: { scrollTop: number; clientHeight: number; scrollHeight: number; top: number }, caja: { top: number; height: number }): number {
  const relativa = caja.top - area.top + area.scrollTop;
  const objetivo = relativa - (area.clientHeight - caja.height) / 2;
  return Math.max(0, Math.min(Math.round(objetivo), Math.max(0, area.scrollHeight - area.clientHeight)));
}
