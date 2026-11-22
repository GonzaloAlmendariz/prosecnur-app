/**
 * Estado efímero del lienzo de Diseño (plan de construcción, sección 3.5): qué
 * bloques están seleccionados, si la biblioteca está abierta y qué página de Diseño
 * se vio por última vez. Nada de esto se guarda en el documento.
 *
 * API para el inspector y la biblioteca (carril B): `useSeleccionStore((s) => s.ids)`
 * da los ids seleccionados en orden de selección; `seleccionar(id)` deja uno solo.
 *
 * Las reglas de la selección son funciones puras (`conSeleccion`), probadas en
 * `useSeleccionStore.test.ts`.
 */

import { create } from "zustand";

/** Selección siguiente tras un clic. `sumar` (Mayús o la tecla del sistema) agrega o quita uno. */
export function conSeleccion(actual: readonly string[], id: string | null, sumar = false): string[] {
  if (id === null) return sumar ? [...actual] : [];
  if (!sumar) return actual.length === 1 && actual[0] === id ? [...actual] : [id];
  return actual.includes(id) ? actual.filter((x) => x !== id) : [...actual, id];
}

/** Lo seleccionado que sigue existiendo (tras borrar, deshacer o cambiar de página). */
export function seleccionVigente(actual: readonly string[], existentes: ReadonlySet<string>): string[] {
  return actual.filter((id) => existentes.has(id));
}

const mismos = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

type SeleccionState = {
  /** Bloques seleccionados, en el orden en que se eligieron. */
  ids: string[];
  /** La biblioteca de preguntas y bloques, a la izquierda del lienzo. */
  bibliotecaAbierta: boolean;
  /** Última página de Diseño: volver desde otra sección la abre de nuevo. */
  ultimaPagina: string | null;
  seleccionar: (id: string | null, opciones?: { sumar?: boolean }) => void;
  /** Reemplaza la selección (marco de selección, duplicar). */
  seleccionarVarios: (ids: readonly string[]) => void;
  /** Quita de la selección lo que ya no está en la página. */
  depurar: (existentes: ReadonlySet<string>) => void;
  alternarBiblioteca: (abierta?: boolean) => void;
  recordarPagina: (id: string | null) => void;
  reiniciar: () => void;
};

/**
 * La biblioteca nace abierta donde cabe como columna (desde 1280 px): quien arma el tablero ve las preguntas
 * sin tener que buscarlas. En escritorio compacto es un cajón sobre el lienzo y nace cerrada.
 */
export function bibliotecaDePartida(): boolean {
  return typeof window !== "undefined" && (window.matchMedia?.("(min-width: 1280px)").matches ?? false);
}

const inicial = () => ({ ids: [] as string[], bibliotecaAbierta: bibliotecaDePartida(), ultimaPagina: null as string | null });

export const useSeleccionStore = create<SeleccionState>((set, get) => ({
  ...inicial(),
  seleccionar(id, opciones) {
    const siguiente = conSeleccion(get().ids, id, opciones?.sumar ?? false);
    if (!mismos(siguiente, get().ids)) set({ ids: siguiente });
  },
  seleccionarVarios(ids) {
    const siguiente = [...new Set(ids)];
    if (!mismos(siguiente, get().ids)) set({ ids: siguiente });
  },
  depurar(existentes) {
    const siguiente = seleccionVigente(get().ids, existentes);
    if (!mismos(siguiente, get().ids)) set({ ids: siguiente });
  },
  alternarBiblioteca(abierta) {
    set((s) => ({ bibliotecaAbierta: abierta ?? !s.bibliotecaAbierta }));
  },
  recordarPagina(id) {
    if (get().ultimaPagina !== id) set({ ultimaPagina: id });
  },
  reiniciar() {
    set(inicial());
  },
}));
