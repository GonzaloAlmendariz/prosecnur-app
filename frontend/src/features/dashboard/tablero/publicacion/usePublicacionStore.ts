/**
 * Estado de la interfaz de Publicación (plan de construcción, E8). El estado duro vive en R: el resumen previo se
 * pide a `GET /paquete/resumen` cada vez que se abre la sección, y el archivo armado queda registrado como
 * entregable de la sesión. Aquí solo vive lo efímero: el último resumen, el diálogo de publicar con su avance y la
 * lista de lo publicado en esta sesión (el motor no lleva todavía una lista de publicados; es una deuda declarada).
 */

import { create } from "zustand";

import { apiTableroPaqueteResumen } from "../../../../api/dashboardTablero";
import type { ArchivoEntregable } from "../../../../components/entregables/tipos";
import type { ResumenDelPaquete } from "../modelo/tipos";
import { siguienteAvance, type AvanceDelArmado } from "./modeloPublicacion";

export type FaseDelDialogo = "cerrado" | "revision" | "armando" | "resultado" | "error" | "cancelado";

export type Publicado = {
  id: string;
  titulo: string;
  archivo: ArchivoEntregable;
  /** ISO 8601 de cuando terminó el armado. */
  fecha: string;
  paginas: number;
  bloques: number;
  /** Combinaciones con al menos un filtro (`combinacionesDeFiltros`). */
  combinaciones: number;
  /** `false` si el zip salió sin la página que abre el tablero (la instalación no la incluye). */
  conVisor?: boolean;
};

export type FalloDelArmado = { codigo: string | null; causa: string };

type Estado = {
  cargaDelResumen: "inicial" | "cargando" | "listo" | "error";
  resumen: ResumenDelPaquete | null;
  errorDelResumen: string | null;
  dialogo: FaseDelDialogo;
  avance: AvanceDelArmado | null;
  fallo: FalloDelArmado | null;
  ultimo: Publicado | null;
  publicados: Publicado[];
  cargarResumen: () => Promise<void>;
  abrirRevision: () => void;
  cerrarDialogo: () => void;
  empezar: () => void;
  avanzar: (mensaje: string | null | undefined) => void;
  terminar: (publicado: Publicado) => void;
  fallar: (fallo: FalloDelArmado) => void;
  cancelar: () => void;
  reiniciar: () => void;
};

const INICIAL = {
  cargaDelResumen: "inicial" as const,
  resumen: null,
  errorDelResumen: null,
  dialogo: "cerrado" as const,
  avance: null,
  fallo: null,
  ultimo: null,
  publicados: [] as Publicado[],
};

let pedido = 0;

export const usePublicacionStore = create<Estado>((set, get) => ({
  ...INICIAL,
  cargarResumen: async () => {
    const mio = ++pedido;
    set({ cargaDelResumen: "cargando", errorDelResumen: null });
    try {
      const resumen = await apiTableroPaqueteResumen();
      if (mio === pedido) set({ resumen, cargaDelResumen: "listo" });
    } catch (e) {
      if (mio === pedido) set({ cargaDelResumen: "error", errorDelResumen: e instanceof Error ? e.message : "No se pudo leer el resumen del tablero publicado." });
    }
  },
  abrirRevision: () => set({ dialogo: "revision", fallo: null, avance: null }),
  cerrarDialogo: () => {
    // Mientras se arma no se cierra: se cancela con su botón.
    if (get().dialogo === "armando") return;
    set({ dialogo: "cerrado" });
  },
  empezar: () => set({ dialogo: "armando", avance: null, fallo: null }),
  avanzar: (mensaje) => set((s) => ({ avance: siguienteAvance(s.avance, mensaje) })),
  terminar: (publicado) => set((s) => ({ dialogo: "resultado", ultimo: publicado, publicados: [publicado, ...s.publicados] })),
  fallar: (fallo) => set({ dialogo: "error", fallo }),
  cancelar: () => set({ dialogo: "cancelado" }),
  reiniciar: () => {
    pedido += 1;
    set({ ...INICIAL, publicados: [] });
  },
}));
