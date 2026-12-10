/**
 * Puente entre el kit (PulsoButton, PulsoSwitch, PulsoSelect, SectionPillbar) y la prueba de vidrio.
 *
 * El kit no importa la librería: lee de este contexto las versiones de vidrio de sus controles. Solo
 * `ZonaVidrio` (Material de campo) las pone, así que la librería viaja en el chunk de ese módulo y
 * el resto de la app no cambia ni carga un byte más que este archivo.
 */

import { createContext, useContext, useEffect, useId, useSyncExternalStore, type ComponentType, type ReactNode, type Ref } from "react";

import { estadoVidrio, pedirSuperficie, soltarSuperficie, suscribirVidrio, tieneSuperficie, type EstadoVidrio } from "./estado";

export type BotonDeVidrioProps = {
  principal: boolean;
  tamano: "control" | "barra";
  className?: string;
  children?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
  /** Atributos nativos del botón (onClick, disabled, aria-*, data-*). */
  nativas: Record<string, unknown>;
  type: "button" | "submit" | "reset";
};

export type InterruptorDeVidrioProps = {
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
  /** Texto visible o, sin él, nombre accesible. */
  rotulo: string;
  visible: boolean;
  disabled: boolean;
  id?: string;
  className?: string;
  title?: string;
};

export type ListaDeVidrioProps = {
  value: string | undefined;
  onValueChange: (value: string) => void;
  options: { value: string; label: ReactNode; disabled?: boolean }[];
  placeholder?: string;
  disabled: boolean;
  name?: string;
  /** Nombre accesible propio; sin él la lista toma el rótulo del campo (`etiquetadaPor`). */
  ariaLabel?: string;
  etiquetadaPor?: string;
  describedBy?: string;
  className?: string;
};

export type KitDeVidrio = {
  Boton: ComponentType<BotonDeVidrioProps>;
  Interruptor: ComponentType<InterruptorDeVidrioProps>;
  Lista: ComponentType<ListaDeVidrioProps>;
  /** Capa de vidrio para una barra propia (pista de secciones): primer hijo de un host `data-glass-host`. */
  Pista: ComponentType;
};

export const VidrioContext = createContext<KitDeVidrio | null>(null);

/** El kit de vidrio si la pantalla está dentro de `ZonaVidrio`; `null` en el resto de la app. */
export function useKitDeVidrio(): KitDeVidrio | null {
  return useContext(VidrioContext);
}

/**
 * Pide una superficie de vidrio mientras `quiere` sea verdadero y dice si la tiene. Fuera del límite,
 * con el vidrio apagado o sin WebGL2 devuelve `false` y el control se dibuja con el estilo actual.
 */
export function useSuperficieDeVidrio(quiere: boolean): boolean {
  const id = useId();
  useEffect(() => {
    if (!quiere) return undefined;
    pedirSuperficie(id);
    return () => soltarSuperficie(id);
  }, [id, quiere]);
  const tiene = useSyncExternalStore(suscribirVidrio, () => tieneSuperficie(id), () => false);
  return quiere && tiene;
}

export function useEstadoVidrio(): EstadoVidrio {
  return useSyncExternalStore(suscribirVidrio, estadoVidrio, estadoVidrio);
}
