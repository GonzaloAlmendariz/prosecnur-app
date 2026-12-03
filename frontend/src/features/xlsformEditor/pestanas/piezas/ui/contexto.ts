// Contexto que comparten las piezas del lienzo: el modelo inyectado, las raíces, el estado efímero que pinta cada pieza
// y las acciones. La ayuda pinta las mismas piezas con un contexto de solo lectura.
import { createContext, useContext } from "react";
import type { ApiModelo, ContextoArmador, ModoArmador, Nodo, Ruta } from "../tipos";
import type { Raices } from "./arbol";
import type { CampoFilas } from "./operaciones";

export type AccionesLienzo = {
  /** Elige (o suelta) el hueco o la pieza de valor de `ruta`. */
  elegir: (ruta: Ruta) => void;
  /** Pone `valor` en `ruta`. `grupo` junta en el historial cambios seguidos del mismo control. */
  poner: (ruta: Ruta, valor: unknown, grupo?: string) => void;
  /** Elige una opción de un selector simple (con sus efectos: cambiar de pregunta vacía sus opciones). */
  elegirOpcion: (ruta: Ruta, campo: string, valor: string) => void;
  quitar: (ruta: Ruta) => void;
  agregarFila: (nodo: Ruta, campo: CampoFilas, fila: unknown, elegirNueva?: boolean) => void;
  insertarFila: (nodo: Ruta, campo: CampoFilas, i: number) => void;
  quitarFila: (nodo: Ruta, campo: CampoFilas, i: number) => void;
  agregarRequisito: () => void;
  requisitoAntes: () => void;
  abrirMenu: (clave: string | null) => void;
};

export type Lienzo = {
  modelo: ApiModelo;
  ctx: ContextoArmador;
  modo: ModoArmador;
  raices: Raices;
  sel: Ruta | null;
  nuevo: string | null;
  menu: string | null;
  saliendo: string | null;
  soloLectura: boolean;
  acciones: AccionesLienzo;
};

export const LienzoContexto = createContext<Lienzo | null>(null);

export function useLienzo(): Lienzo {
  const v = useContext(LienzoContexto);
  if (!v) throw new Error("Las piezas se pintan dentro de un ArmadorPiezas.");
  return v;
}

const nada = () => undefined;
export const ACCIONES_INERTES: AccionesLienzo = {
  elegir: nada, poner: nada, elegirOpcion: nada, quitar: nada, agregarFila: nada, insertarFila: nada,
  quitarFila: nada, agregarRequisito: nada, requisitoAntes: nada, abrirMenu: nada,
};

/** Nombre corto de una pieza puesta, como en la paleta. */
export const nombreCorto = (modelo: ApiModelo) => (n: Nodo): string => modelo.PIEZAS[n.k]?.nombre ?? n.k;

/** Movimiento reducido pedido por el sistema. */
export function quieto(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
