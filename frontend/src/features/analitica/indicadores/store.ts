import { create } from "zustand";

import type { DocumentoDeIndicadores, ResumenDeIndicador, UsosDeIndicador } from "../../../api/indicadores";
import type { FiltroDeCatalogo, VistaDeIndicadores } from "./modeloDeIndicadores";

// Estado UI de Analítica › Indicadores (patrón de `validacion/store.ts`). El
// documento vive en el backend, por base; aquí solo se guarda la última lectura
// de la base abierta, la cifra y los usos de cada indicador tal como llegaron,
// y lo que el usuario mira: la vista, la búsqueda, el filtro y el corte de la
// desagregación. El indicador elegido no vive aquí: lo dice la dirección
// (`?panel=ficha-indicador&foco=<id>`).

export type LecturaDeIndicadores =
  | { fase: "cargando" }
  | { fase: "error"; mensaje: string }
  | { fase: "lista"; doc: DocumentoDeIndicadores };

export type CifraLeida =
  | { fase: "cargando" }
  | { fase: "error"; mensaje: string }
  | { fase: "lista"; resumen: ResumenDeIndicador };

type IndicadoresState = {
  /** La base cuya lectura está en el store. */
  base: string | null;
  lectura: LecturaDeIndicadores;
  cifras: Record<string, CifraLeida>;
  /** `null` mientras se piden o si fallaron: un uso no leído no cuenta como cero. */
  usos: Record<string, UsosDeIndicador | null>;
  vista: VistaDeIndicadores;
  /** El asistente de Dimensiones, que sigue alcanzable hasta que el creador lo reemplace (F2.2). */
  asistente: boolean;
  busqueda: string;
  filtro: FiltroDeCatalogo;
  /** Variable de la desagregación de la ficha, por base. */
  corte: Record<string, string>;

  empezarLectura: (base: string) => void;
  leido: (base: string, doc: DocumentoDeIndicadores) => void;
  fallo: (base: string, mensaje: string) => void;
  cifraLeida: (base: string, id: string, cifra: CifraLeida) => void;
  usosLeidos: (base: string, id: string, usos: UsosDeIndicador | null) => void;
  setVista: (vista: VistaDeIndicadores) => void;
  setAsistente: (abierto: boolean) => void;
  setBusqueda: (busqueda: string) => void;
  setFiltro: (filtro: FiltroDeCatalogo) => void;
  setCorte: (base: string, variable: string) => void;
};

export const useIndicadoresStore = create<IndicadoresState>((set) => ({
  base: null,
  lectura: { fase: "cargando" },
  cifras: {},
  usos: {},
  vista: "catalogo",
  asistente: false,
  busqueda: "",
  filtro: "todos",
  corte: {},

  // Una lectura nueva descarta las cifras y los usos de la anterior: pueden ser de otra base o de otra revisión.
  empezarLectura: (base) => set({ base, lectura: { fase: "cargando" }, cifras: {}, usos: {} }),
  leido: (base, doc) => set((s) => (s.base === base ? { lectura: { fase: "lista", doc } } : s)),
  fallo: (base, mensaje) => set((s) => (s.base === base ? { lectura: { fase: "error", mensaje } } : s)),
  cifraLeida: (base, id, cifra) => set((s) => (s.base === base ? { cifras: { ...s.cifras, [id]: cifra } } : s)),
  usosLeidos: (base, id, usos) => set((s) => (s.base === base ? { usos: { ...s.usos, [id]: usos } } : s)),
  setVista: (vista) => set({ vista }),
  setAsistente: (asistente) => set({ asistente }),
  setBusqueda: (busqueda) => set({ busqueda }),
  setFiltro: (filtro) => set({ filtro }),
  setCorte: (base, variable) => set((s) => ({ corte: { ...s.corte, [base]: variable } })),
}));
