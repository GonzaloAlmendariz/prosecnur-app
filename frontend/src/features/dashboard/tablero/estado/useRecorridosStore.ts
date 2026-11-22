/**
 * Estado efímero de la sección Recorridos (plan de construcción, sección 3.5): qué
 * lámina se vio por última vez en cada recorrido, si la galería de maquetas cambia la
 * lámina o crea una nueva, y si alguna lámina visible espera sus cifras (la readiness
 * de la vista). El documento, con sus recorridos, vive en `useTableroStore` y se edita
 * con las operaciones puras de `modelo/operacionesDeRecorridos.ts`, que pasan por su
 * historial y su guardado por lotes; aquí no hay historial propio.
 *
 * Las reglas que deciden qué recorrido y qué lámina se abren son puras
 * (`recorridoElegido`, `laminaElegida`) y las prueba `useRecorridosStore.test.ts`.
 */

import { create } from "zustand";

import type { Paso, Recorrido, Tablero } from "../modelo/tipos";

/** La dirección normaliza los ids (minúsculas, guion bajo a guion): se compara por esa forma. */
export const comoEnLaDireccion = (id: string): string => id.trim().toLowerCase().replace(/_/g, "-");

const mismoId = (id: string, pedido: string | null | undefined) =>
  pedido !== null && pedido !== undefined && (id === pedido || comoEnLaDireccion(id) === comoEnLaDireccion(pedido));

/**
 * El recorrido que se abre: el que nombra la dirección (`pestana`), o el primero. `retirado`:
 * la dirección pedía uno que ya no existe y la vista lo dice en vez de cambiar en silencio.
 */
export function recorridoElegido(t: Pick<Tablero, "recorridos">, pestana: string | null | undefined): { recorrido: Recorrido | null; retirado: boolean } {
  const primero = t.recorridos[0] ?? null;
  if (!pestana) return { recorrido: primero, retirado: false };
  const encontrado = t.recorridos.find((r) => mismoId(r.id, pestana));
  return encontrado ? { recorrido: encontrado, retirado: false } : { recorrido: primero, retirado: primero !== null };
}

/** La lámina que se abre: la de `foco`, la última vista en ese recorrido o la primera. */
export function laminaElegida(recorrido: Recorrido | null, foco: string | null | undefined, ultima: string | null | undefined): Paso | null {
  if (!recorrido || !recorrido.pasos.length) return null;
  return (
    recorrido.pasos.find((p) => mismoId(p.id, foco)) ??
    recorrido.pasos.find((p) => mismoId(p.id, ultima)) ??
    recorrido.pasos[0]
  );
}

export type ModoDeGaleria = "cambiar" | "nueva";

/**
 * "Explorar el tablero" desde una lámina: la dirección a la que se vuelve (el recorrido, la
 * lámina y, si se presentaba, la presentación) y el número de la lámina, que dice la barra.
 */
export type Exploracion = { volverA: string; indice: number };

type RecorridosState = {
  /** Última lámina vista en cada recorrido, por id del recorrido. */
  ultimaLamina: Record<string, string>;
  /** La galería de maquetas cambia la maqueta de la lámina elegida o agrega una lámina nueva después de ella. */
  modoGaleria: ModoDeGaleria;
  /** Alguna lámina visible espera sus cifras de R. */
  calculando: boolean;
  /** El recorrido abierto por última vez: "Grabar paso" agrega ahí la lámina. */
  ultimoRecorrido: string | null;
  /** Se exploraba el tablero desde una lámina: la barra "Volver a la lámina" lo dice. */
  explorando: Exploracion | null;
  recordarLamina: (recorrido: string, paso: string) => void;
  explorar: (exploracion: Exploracion | null) => void;
  elegirModoGaleria: (modo: ModoDeGaleria) => void;
  ponerCalculando: (calculando: boolean) => void;
  /** Proyecto o sesión nuevos: lo recordado no vale. */
  reiniciar: () => void;
};

const INICIAL = {
  ultimaLamina: {} as Record<string, string>,
  modoGaleria: "cambiar" as ModoDeGaleria,
  calculando: false,
  ultimoRecorrido: null as string | null,
  explorando: null as Exploracion | null,
};

export const useRecorridosStore = create<RecorridosState>((set) => ({
  ...INICIAL,
  recordarLamina: (recorrido, paso) =>
    set((s) =>
      s.ultimaLamina[recorrido] === paso && s.ultimoRecorrido === recorrido
        ? s
        : { ultimaLamina: { ...s.ultimaLamina, [recorrido]: paso }, ultimoRecorrido: recorrido },
    ),
  explorar: (explorando) => set({ explorando }),
  elegirModoGaleria: (modoGaleria) => set((s) => (s.modoGaleria === modoGaleria ? s : { modoGaleria })),
  ponerCalculando: (calculando) => set((s) => (s.calculando === calculando ? s : { calculando })),
  reiniciar: () => set({ ...INICIAL, ultimaLamina: {} }),
}));
