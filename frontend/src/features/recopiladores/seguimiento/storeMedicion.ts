// Estado de la medición de envíos (Flujo de respuesta, Prueba de horarios y
// Correo personal). Lo duro vive en el backend, scopeado por la sesión del
// proyecto: el catálogo leído, las series, los recordatorios, el canal y los
// resultados. Aquí está la última lectura de eso y lo efímero de la vista: qué
// campañas están elegidas para armar series y si los ajustes están a la vista.

import { create } from "zustand";

import {
  apiGuardarMedicion,
  apiMedicion,
  apiResultadosMedicion,
  type CambioDeMedicion,
  type EstadoMedicion,
  type ResultadosMedicion,
} from "../../../api/mailMedicion";
import { mensajeDeError } from "../correos/mailchimpPorApiModel";
import type { Carga } from "./store";

export type EstadoDeMedicion = {
  estado: EstadoMedicion | null;
  carga: Carga;
  error: string;
  resultados: ResultadosMedicion | null;
  leyendoResultados: boolean;
  errorResultados: string;
  /** Campañas del catálogo elegidas para armar series (estado de la vista). */
  elegidas: string[];
  ajustesAbiertos: boolean;

  cargar: (opciones?: { silencioso?: boolean }) => Promise<void>;
  cargarResultados: () => Promise<void>;
  aplicar: (estado: EstadoMedicion) => void;
  /** Guarda un cambio parcial, adopta el estado que devuelve y vuelve a leer los resultados. */
  guardar: (cambio: CambioDeMedicion) => Promise<boolean>;
  alternarElegida: (id: string, elegida: boolean) => void;
  setElegidas: (ids: string[]) => void;
  setAjustesAbiertos: (abiertos: boolean) => void;
  reset: () => void;
};

const INICIAL = {
  estado: null,
  carga: "inicial" as Carga,
  error: "",
  resultados: null,
  leyendoResultados: false,
  errorResultados: "",
  elegidas: [] as string[],
  ajustesAbiertos: false,
};

export const useMedicionStore = create<EstadoDeMedicion>((set, get) => ({
  ...INICIAL,

  cargar: async ({ silencioso = false } = {}) => {
    if (!silencioso) set({ carga: "cargando", error: "" });
    try {
      get().aplicar(await apiMedicion());
    } catch (e) {
      if (!silencioso || !get().estado) set({ carga: "error", error: mensajeDeError(e, "No se pudo leer la medición de envíos.") });
    }
  },

  cargarResultados: async () => {
    set({ leyendoResultados: true, errorResultados: "" });
    try {
      set({ resultados: await apiResultadosMedicion(), leyendoResultados: false });
    } catch (e) {
      set({ leyendoResultados: false, errorResultados: mensajeDeError(e, "No se pudieron leer los resultados.") });
    }
  },

  aplicar: (estado) => set((s) => {
    // Una campaña que salió del catálogo deja de estar elegida.
    const ids = new Set(estado.catalogo.map((c) => c.id));
    return { estado, carga: "lista", error: "", elegidas: s.elegidas.filter((id) => ids.has(id)) };
  }),

  guardar: async (cambio) => {
    try {
      get().aplicar(await apiGuardarMedicion(cambio));
      void get().cargarResultados();
      return true;
    } catch (e) {
      set({ error: mensajeDeError(e, "No se pudo guardar.") });
      return false;
    }
  },

  alternarElegida: (id, elegida) => set((s) => ({
    elegidas: elegida ? [...new Set([...s.elegidas, id])] : s.elegidas.filter((x) => x !== id),
  })),

  setElegidas: (ids) => set({ elegidas: [...new Set(ids)] }),

  setAjustesAbiertos: (ajustesAbiertos) => set({ ajustesAbiertos }),

  reset: () => set({ ...INICIAL, elegidas: [] }),
}));

/** Lee el estado y los resultados al entrar a una pestaña que los muestra. */
export function cargarMedicion(): void {
  const st = useMedicionStore.getState();
  void st.cargar({ silencioso: st.estado !== null });
  void st.cargarResultados();
}
