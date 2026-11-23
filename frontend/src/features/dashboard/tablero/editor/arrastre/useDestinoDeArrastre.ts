/**
 * Destino de una pregunta que se arrastra de la biblioteca al lienzo: la celda de la rejilla donde caerá su bloque.
 * Estado efímero, nada se guarda.
 *
 * El lienzo registra cómo se traduce un punto de la pantalla a esa celda (`resolver`: conoce su rejilla y sus filas);
 * el arrastre le pasa el puntero en cada movimiento y deja el resultado en `guia`, que el lienzo dibuja como celda
 * fantasma y que se usa al soltar. Así la guía y el lugar donde queda el bloque son el mismo cálculo.
 */

import { create } from "zustand";
import type { Tamano } from "../../modelo/lugarDeBloque";
import type { Posicion } from "../../modelo/tipos";

export type ResolverDeDestino = (punto: { x: number; y: number }, tamano: Tamano) => Posicion | null;

type DestinoState = {
  guia: Posicion | null;
  resolver: ResolverDeDestino | null;
  registrar: (resolver: ResolverDeDestino | null) => void;
  /** El puntero se movió con una pregunta en vuelo: `null` cuando sale del lienzo. */
  apuntar: (punto: { x: number; y: number } | null, tamano: Tamano) => void;
  limpiar: () => void;
};

const misma = (a: Posicion | null, b: Posicion | null) => a === b || (!!a && !!b && a.col === b.col && a.fila === b.fila && a.ancho === b.ancho && a.alto === b.alto);

export const useDestinoDeArrastre = create<DestinoState>((set, get) => ({
  guia: null,
  resolver: null,
  registrar: (resolver) => set({ resolver }),
  apuntar: (punto, tamano) => {
    const guia = punto ? (get().resolver?.(punto, tamano) ?? null) : null;
    if (!misma(guia, get().guia)) set({ guia });
  },
  limpiar: () => {
    if (get().guia) set({ guia: null });
  },
}));
