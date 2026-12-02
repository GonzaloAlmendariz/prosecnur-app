import { create } from "zustand";

import type { DocumentoDeIndicadores, ResumenDeIndicador, UsosDeIndicador } from "../../../api/indicadores";
import { analisisDelDocumento, type Analisis } from "./analisis/modeloDeAnalisis";
import type { Borrador } from "./borrador";
import type { FiltroDeCatalogo } from "./modeloDeIndicadores";

// Estado UI de Analítica › Indicadores (patrón de `validacion/store.ts`). El
// documento vive en el backend, por base; aquí solo se guarda la última lectura
// de la base abierta, la cifra y los usos de cada indicador tal como llegaron,
// y lo que el usuario mira: la vista, la búsqueda, el filtro y el corte de la
// desagregación. El indicador elegido no vive aquí: lo dice la dirección
// (`?panel=ficha-indicador&foco=<id>`).
//
// El constructor (F2.2) guarda aquí el borrador del indicador abierto, la foto
// con que se abrió (para saber si hay cambios), su vista previa y en qué va su
// guardado. Nada se escribe hasta "Listo" (Gonzalo, 2026-12-01: vista previa
// sin guardar); la vista previa la calcula el motor sin escribir. Un conflicto
// de revisión relee el documento y deja el borrador como estaba.

export type LecturaDeIndicadores =
  | { fase: "cargando" }
  | { fase: "error"; mensaje: string }
  | { fase: "lista"; doc: DocumentoDeIndicadores };

export type CifraLeida =
  | { fase: "cargando" }
  | { fase: "error"; mensaje: string }
  | { fase: "lista"; resumen: ResumenDeIndicador };

export type EstadoDeGuardado =
  | { fase: "editando" }
  | { fase: "guardando" }
  /** Se pidió guardar y le falta algo; lo guardado antes sigue igual. */
  | { fase: "incompleto"; falta: string }
  | { fase: "error"; mensaje: string }
  /** Otra escritura subió la revisión: se releyó y el borrador espera a que se pida guardarlo. */
  | { fase: "conflicto" };

/** La cifra del borrador que da el motor sin escribir (`POST /resumen` con el borrador). */
export type VistaPrevia =
  | { fase: "falta"; falta: string }
  | { fase: "calculando"; anterior: ResumenDeIndicador | null }
  | { fase: "lista"; resumen: ResumenDeIndicador; indicador: Record<string, unknown>; version: number; ms: number }
  /** El motor rechazó el borrador (422 con su causa) o la petición falló. */
  | { fase: "error"; mensaje: string; anterior: ResumenDeIndicador | null };

/** ¿El borrador difiere de como se abrió? Uno nuevo siempre tiene algo que guardar. */
export function hayCambios(borrador: Borrador | null, original: string | null): boolean {
  if (!borrador) return false;
  return borrador.nuevo || original === null || JSON.stringify(borrador) !== original;
}

type IndicadoresState = {
  /** La base cuya lectura está en el store. */
  base: string | null;
  lectura: LecturaDeIndicadores;
  cifras: Record<string, CifraLeida>;
  /** `null` mientras se piden o si fallaron: un uso no leído no cuenta como cero. */
  usos: Record<string, UsosDeIndicador | null>;
  /**
   * Los análisis de cada base, como se editan. Se guardan en el documento de
   * indicadores (y con él en el `.pulso`) poco después de cada cambio; cada
   * lectura del documento los repone desde lo guardado.
   */
  analisis: Record<string, Analisis[]>;
  /** Cifras de los análisis por pedido (`claveDePedido`); se descartan con cada lectura del documento. */
  cifrasDeAnalisis: Record<string, CifraLeida>;
  /** El asistente de Dimensiones, que sigue alcanzable hasta que el creador lo reemplace (F2.2). */
  asistente: boolean;
  busqueda: string;
  filtro: FiltroDeCatalogo;
  /** Variable de la desagregación de la ficha, por base. */
  corte: Record<string, string>;
  /** El indicador abierto en el constructor. */
  borrador: Borrador | null;
  /** El borrador tal como se abrió, en JSON; `null` si es nuevo. */
  borradorOriginal: string | null;
  guardado: EstadoDeGuardado;
  vistaPrevia: VistaPrevia;
  /** Cuenta los cambios del borrador: la vista previa sabe si lo que pidió sigue siendo lo último. */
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
  agregarAnalisis: (base: string, a: Analisis) => void;
  cambiarAnalisis: (base: string, id: string, cambio: (a: Analisis) => Analisis) => void;
  quitarAnalisis: (base: string, id: string) => void;
  cifraDeAnalisisLeida: (base: string, clave: string, cifra: CifraLeida) => void;
  /** Se guardaron los análisis: el documento sube de revisión sin descartar las cifras de los análisis. */
  analisisGuardados: (base: string, doc: DocumentoDeIndicadores) => void;
  setAsistente: (abierto: boolean) => void;
  setBusqueda: (busqueda: string) => void;
  setFiltro: (filtro: FiltroDeCatalogo) => void;
  setCorte: (base: string, variable: string) => void;
  /** Abre un borrador; uno nuevo queda pendiente de guardarse. */
  abrirBorrador: (borrador: Borrador | null) => void;
  editarBorrador: (cambio: (b: Borrador) => Borrador) => void;
  setGuardado: (guardado: EstadoDeGuardado) => void;
  setVistaPrevia: (vista: VistaPrevia) => void;
  setDimensionNueva: (id: string | null) => void;
  setBorrando: (id: string | null) => void;
};

export const useIndicadoresStore = create<IndicadoresState>((set) => ({
  base: null,
  lectura: { fase: "cargando" },
  cifras: {},
  usos: {},
  analisis: {},
  cifrasDeAnalisis: {},
  asistente: false,
  busqueda: "",
  filtro: "todos",
  corte: {},
  borrador: null,
  borradorOriginal: null,
  guardado: { fase: "editando" },
  vistaPrevia: { fase: "calculando", anterior: null },
  cambios: 0,
  dimensionNueva: null,
  borrando: null,

  // Una lectura nueva descarta las cifras y los usos de la anterior: pueden ser de otra base o de otra revisión.
  empezarLectura: (base) => set({ base, lectura: { fase: "cargando" }, cifras: {}, usos: {}, cifrasDeAnalisis: {} }),
  // Una escritura cambia definiciones: las cifras de los análisis se vuelven a pedir.
  leido: (base, doc) => set((s) => (s.base === base
    ? { lectura: { fase: "lista", doc }, cifrasDeAnalisis: {}, analisis: { ...s.analisis, [base]: analisisDelDocumento(doc.analisis) } }
    : s)),
  analisisGuardados: (base, doc) => set((s) => (s.base === base ? { lectura: { fase: "lista", doc } } : s)),
  fallo: (base, mensaje) => set((s) => (s.base === base ? { lectura: { fase: "error", mensaje } } : s)),
  cifraLeida: (base, id, cifra) => set((s) => (s.base === base ? { cifras: { ...s.cifras, [id]: cifra } } : s)),
  usosLeidos: (base, id, usos) => set((s) => (s.base === base ? { usos: { ...s.usos, [id]: usos } } : s)),
  agregarAnalisis: (base, a) => set((s) => ({ analisis: { ...s.analisis, [base]: [...(s.analisis[base] ?? []), a] } })),
  cambiarAnalisis: (base, id, cambio) => set((s) => ({
    analisis: { ...s.analisis, [base]: (s.analisis[base] ?? []).map((a) => (a.id === id ? cambio(a) : a)) },
  })),
  quitarAnalisis: (base, id) => set((s) => ({ analisis: { ...s.analisis, [base]: (s.analisis[base] ?? []).filter((a) => a.id !== id) } })),
  cifraDeAnalisisLeida: (base, clave, cifra) => set((s) => (s.base === base ? { cifrasDeAnalisis: { ...s.cifrasDeAnalisis, [clave]: cifra } } : s)),
  setAsistente: (asistente) => set({ asistente }),
  setBusqueda: (busqueda) => set({ busqueda }),
  setFiltro: (filtro) => set({ filtro }),
  setCorte: (base, variable) => set((s) => ({ corte: { ...s.corte, [base]: variable } })),
  abrirBorrador: (borrador) => set((s) => ({
    borrador,
    borradorOriginal: borrador && !borrador.nuevo ? JSON.stringify(borrador) : null,
    guardado: { fase: "editando" },
    vistaPrevia: { fase: "calculando", anterior: null },
    cambios: s.cambios + 1,
    borrando: null,
  })),
  editarBorrador: (cambio) => set((s) => (s.borrador
    ? {
        borrador: cambio(s.borrador),
        cambios: s.cambios + 1,
        // Un conflicto se resuelve a pedido: editar no lo borra.
        guardado: s.guardado.fase === "conflicto" ? s.guardado : { fase: "editando" },
      }
    : s)),
  setGuardado: (guardado) => set({ guardado }),
  setVistaPrevia: (vistaPrevia) => set({ vistaPrevia }),
  setDimensionNueva: (dimensionNueva) => set({ dimensionNueva }),
  setBorrando: (borrando) => set({ borrando }),
}));
