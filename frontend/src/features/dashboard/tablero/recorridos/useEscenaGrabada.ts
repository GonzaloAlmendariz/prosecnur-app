/**
 * La última escena grabada desde Diseño (auditoría del editor, K4): qué se grabó, en qué recorrido y si todavía se
 * puede deshacer. La lee la tarjeta `EscenaGrabada`, que muestra su miniatura, deja cambiar el recorrido de destino y
 * ofrece "Deshacer". Es estado de la interfaz: el documento con la escena vive en `useTableroStore`.
 *
 * "Deshacer" y "cambiar de recorrido" usan el historial del tablero, así que solo valen mientras el último paso de
 * deshacer sea la grabación: `cima` es ese paso. Si después se editó algo o se deshizo por otro camino, la tarjeta se
 * cierra en vez de deshacer otra cosa (`sigueVigente`).
 */

import { create } from "zustand";

import { useRecorridosStore } from "../estado/useRecorridosStore";
import { useTableroStore } from "../estado/useTableroStore";
import type { Filtro, Pagina, Tablero } from "../modelo/tipos";
import { grabarEscena, type EscenaGrabada } from "./accionesDeEscenas";
import type { DatosParaProponer } from "./laminasDePartida";

export type Grabacion = EscenaGrabada & {
  /** Lo que se grabó, para volver a grabarlo en otro recorrido. */
  pagina: Pagina;
  filtro: readonly Filtro[];
  ids: readonly string[];
  datos: DatosParaProponer;
  /** El paso de deshacer que dejó la grabación. */
  cima: Tablero | null;
  /** Cambia en cada grabación: la tarjeta vuelve a contar su tiempo. */
  vez: number;
};

type EstadoDeLaGrabacion = { grabacion: Grabacion | null };

export const useEscenaGrabada = create<EstadoDeLaGrabacion>(() => ({ grabacion: null }));

const cimaDelHistorial = (): Tablero | null => {
  const atras = useTableroStore.getState().historial.atras;
  return atras[atras.length - 1] ?? null;
};

/** ¿El último paso de deshacer sigue siendo la grabación? */
export function sigueVigente(g: Pick<Grabacion, "cima">, cimaActual: Tablero | null): boolean {
  return g.cima !== null && g.cima === cimaActual;
}

let vez = 0;

/** Graba la escena y abre la tarjeta. `destino`: un recorrido, `DESTINO_NUEVO` o `null` (el abierto por última vez). */
export function grabarYMostrar(pagina: Pagina, filtro: readonly Filtro[], ids: readonly string[], datos: DatosParaProponer, destino: string | null = null): EscenaGrabada | null {
  const r = grabarEscena(pagina, filtro, ids, datos, destino);
  if (!r) return null;
  useRecorridosStore.getState().recordarLamina(r.recorrido, r.escena);
  vez += 1;
  useEscenaGrabada.setState({ grabacion: { ...r, pagina, filtro, ids, datos, cima: cimaDelHistorial(), vez } });
  return r;
}

export function cerrarGrabacion(): void {
  if (useEscenaGrabada.getState().grabacion) useEscenaGrabada.setState({ grabacion: null });
}

/** Quita la escena grabada (un paso de deshacer) y cierra la tarjeta. */
export function deshacerGrabacion(): boolean {
  const g = useEscenaGrabada.getState().grabacion;
  cerrarGrabacion();
  if (!g || !sigueVigente(g, cimaDelHistorial())) return false;
  useTableroStore.getState().deshacer();
  return true;
}

/** La misma escena, en otro recorrido: deshace la grabación y la repite allí. */
export function moverGrabacion(destino: string): EscenaGrabada | null {
  const g = useEscenaGrabada.getState().grabacion;
  if (!g || destino === g.recorrido || !sigueVigente(g, cimaDelHistorial())) return null;
  useTableroStore.getState().deshacer();
  return grabarYMostrar(g.pagina, g.filtro, g.ids, g.datos, destino);
}
