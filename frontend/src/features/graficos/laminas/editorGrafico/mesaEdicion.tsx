// La mesa de edición de un gráfico: la lámina y, a su derecha, un panel de tarjetas con dos pestañas: las variables
// con que se hace y sus ajustes. El panel del gráfico (DatosGrafico) sigue siendo uno solo: lo que va en otra zona se
// envía allí con un portal. Fuera de la mesa todo se dibuja en su lugar.

import { createContext, useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";

export type ZonasMesa = {
  /** Pestaña Variables. */
  variables: HTMLElement | null;
  /** El tipo de gráfico y su cambio, en la cabecera del panel. */
  tipo: HTMLElement | null;
  /** Los avisos de la lámina, bajo las pestañas: se ven en las dos. */
  avisos: HTMLElement | null;
};

export const ContextoMesa = createContext<ZonasMesa | null>(null);
export const useMesa = (): ZonasMesa | null => useContext(ContextoMesa);

export function EnZona({ zona, children }: { zona: keyof ZonasMesa; children: ReactNode }) {
  const mesa = useMesa();
  if (!mesa) return <>{children}</>;
  const destino = mesa[zona];
  return destino ? createPortal(children, destino) : null;
}
