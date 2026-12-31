// Qué se lee en el centro de Cruces (la tabla de la pregunta o la lista de diferencias), en qué orden va la lista y
// qué celda se abrió desde ella. Es efímero, como `vistaDeTablasStore`: no se guarda ni cambia el archivo.

import { create } from "zustand";

import type { DiferenciaDeCruces } from "../../../api/analiticaCrucesDiferencias";

export type LecturaDeCruces = "tabla" | "diferencias";
export type OrdenDeDiferencias = "pregunta" | "tamano";
export type CeldaMarcada = Pick<DiferenciaDeCruces, "variable" | "servicio" | "fila" | "cruce" | "columna"> & {
  /** La columna del otro grupo; `null` si es el resto de los casos. */
  par: string | null;
};

type Estado = {
  lectura: LecturaDeCruces;
  orden: OrdenDeDiferencias;
  marcada: CeldaMarcada | null;
  ver: (lectura: LecturaDeCruces) => void;
  ordenar: (orden: OrdenDeDiferencias) => void;
  /** Muestra la tabla con la celda de una diferencia marcada. */
  abrir: (diferencia: DiferenciaDeCruces) => void;
  /** Muestra la tabla sin celda marcada (una pregunta elegida en la lista). */
  soltar: () => void;
};

export const useDiferenciasStore = create<Estado>((set) => ({
  lectura: "tabla",
  orden: "pregunta",
  marcada: null,
  ver: (lectura) => set({ lectura }),
  ordenar: (orden) => set({ orden }),
  abrir: ({ variable, servicio, fila, cruce, columna, mayor, menor }) => set({
    lectura: "tabla",
    marcada: { variable, servicio, fila, cruce, columna, par: mayor.codigo === columna ? menor.codigo : mayor.codigo },
  }),
  soltar: () => set({ lectura: "tabla", marcada: null }),
}));
