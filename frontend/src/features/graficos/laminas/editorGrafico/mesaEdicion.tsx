// La mesa de edición de un gráfico: la barra arriba, la lámina al centro, los ajustes a su derecha y las variables
// debajo, a todo el ancho. El panel del gráfico (DatosGrafico) sigue siendo uno solo: lo que va en otra zona se envía
// allí con un portal. Fuera de la mesa todo se dibuja en su lugar, dentro del panel.

import { createContext, useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";

export type ZonasMesa = {
  /** Las variables del gráfico, debajo de la lámina. */
  variables: HTMLElement | null;
  /** El tipo de gráfico y su cambio, en la barra. */
  tipo: HTMLElement | null;
};

export const ContextoMesa = createContext<ZonasMesa | null>(null);
export const useMesa = (): ZonasMesa | null => useContext(ContextoMesa);

export function EnZona({ zona, children }: { zona: keyof ZonasMesa; children: ReactNode }) {
  const mesa = useMesa();
  if (!mesa) return <>{children}</>;
  const destino = mesa[zona];
  return destino ? createPortal(children, destino) : null;
}
