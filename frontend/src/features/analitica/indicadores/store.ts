import { create } from "zustand";

import type { DocumentoDeIndicadores, ResumenDeIndicador, UsosDeIndicador } from "../../../api/indicadores";
import type { Borrador } from "./borrador";
import type { FiltroDeCatalogo, VistaDeIndicadores } from "./modeloDeIndicadores";

// Estado UI de Analítica › Indicadores (patrón de `validacion/store.ts`). El
// documento vive en el backend, por base; aquí solo se guarda la última lectura
// de la base abierta, la cifra y los usos de cada indicador tal como llegaron,
// y lo que el usuario mira: la vista, la búsqueda, el filtro y el corte de la
// desagregación. El indicador elegido no vive aquí: lo dice la dirección
// (`?panel=ficha-indicador&foco=<id>`).
//
// El constructor (F2.2) guarda aquí el borrador del indicador abierto y en qué
// va su guardado. El borrador es lo que el analista escribe; lo guardado es lo
// que devolvió el PUT. Un conflicto de revisión relee el documento y deja el
// borrador como estaba.

export type LecturaDeIndicadores =
  | { fase: "cargando" }
  | { fase: "error"; mensaje: string }
  | { fase: "lista"; doc: DocumentoDeIndicadores };

export type CifraLeida =
  | { fase: "cargando" }
  | { fase: "error"; mensaje: string }
  | { fase: "lista"; resumen: ResumenDeIndicador };

export type EstadoDeGuardado =
  | { fase: "guardado" }
  | { fase: "pendiente" }
  | { fase: "guardando" }
  /** Le falta algo para poder guardarse; lo guardado antes sigue igual. */
  | { fase: "incompleto"; falta: string }
  | { fase: "error"; mensaje: string }
  /** Otra escritura subió la revisión: se releyó y el borrador espera a que se pida guardarlo. */
  | { fase: "conflicto" };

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
  /** El indicador abierto en el constructor. */
  borrador: Borrador | null;
  guardado: EstadoDeGuardado;
  /** Cuenta los cambios del borrador: el guardado sabe si lo que envió sigue siendo lo último. */
  cambios: number;
  /** La dimensión en que la galería crea el indicador nuevo. */
  dimensionNueva: string | null;
  /** Indicador con la confirmación de borrado abierta en su ficha. */
  borrando: string | null;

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
  /** Abre un borrador; uno nuevo queda pendiente de guardarse. */
  abrirBorrador: (borrador: Borrador | null) => void;
  editarBorrador: (cambio: (b: Borrador) => Borrador) => void;
  /** El PUT guardó el borrador: deja de ser nuevo y, si el motor le armó su valor por caso, lo dice. */
  borradorGuardado: (id: string, conCaso: boolean) => void;
  setGuardado: (guardado: EstadoDeGuardado) => void;
  /** Vuelve a pedir el guardado del borrador (tras un conflicto o un error). */
  reintentarGuardado: () => void;
  setDimensionNueva: (id: string | null) => void;
  setBorrando: (id: string | null) => void;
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
  borrador: null,
  guardado: { fase: "guardado" },
  cambios: 0,
  dimensionNueva: null,
  borrando: null,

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
  abrirBorrador: (borrador) => set((s) => ({
    borrador,
    guardado: borrador?.nuevo ? { fase: "pendiente" } : { fase: "guardado" },
    cambios: borrador?.nuevo ? s.cambios + 1 : s.cambios,
    borrando: null,
  })),
  editarBorrador: (cambio) => set((s) => (s.borrador
    ? {
        borrador: cambio(s.borrador),
        cambios: s.cambios + 1,
        // Un conflicto se resuelve a pedido: editar no lo borra.
        guardado: s.guardado.fase === "conflicto" ? s.guardado : { fase: "pendiente" },
      }
    : s)),
  borradorGuardado: (id, conCaso) => set((s) => (s.borrador?.id === id
    ? { borrador: { ...s.borrador, nuevo: false, conCaso: s.borrador.conCaso || conCaso } }
    : s)),
  setGuardado: (guardado) => set({ guardado }),
  reintentarGuardado: () => set((s) => ({ guardado: { fase: "pendiente" }, cambios: s.cambios + 1 })),
  setDimensionNueva: (dimensionNueva) => set({ dimensionNueva }),
  setBorrando: (borrando) => set({ borrando }),
}));
