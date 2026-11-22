/**
 * Estado del tablero en el editor (plan de construcción, sección 3.5).
 *
 * El documento duro vive en R (`dashboard_tablero`, scopeado por la sesión). Aquí
 * vive la copia que se edita, la revisión que R guardó por última vez y el estado
 * del guardado, que es lo que la barra del módulo muestra. Cada cambio pasa por el
 * guardado por lotes (`guardadoPorLotes.ts`): nada de mutaciones optimistas que no
 * se puedan reconciliar, porque lo que se pinta como guardado es lo que R devolvió.
 *
 * Desde la etapa E2, cada edición deja un paso en el historial de deshacer
 * (`historial.ts`, 80 pasos). Deshacer y rehacer también pasan por el guardado por
 * lotes: lo que se ve es lo que se escribe.
 */

import { create, type StoreApi, type UseBoundStore } from "zustand";

import {
  apiTableroFuente,
  apiTableroGuardar,
  apiTableroLeer,
  apiTableroPlantilla,
  type PlantillaArmada,
} from "../../../../api/dashboardTablero";
import { armarAutomaticamente } from "../editor/plantillasDeEmpezar";
import type { FuenteDelTablero, Tablero } from "../modelo/tipos";
import { crearGuardadoPorLotes, type GuardadoPorLotes } from "./guardadoPorLotes";
import { deshacer as pasoAtras, historialVacio, registrar, rehacer as pasoAdelante, type Historial } from "./historial";

/** Lo que dice la barra: guardado, con cambios por guardar, guardando, conflicto o error. */
export type EstadoDeGuardado = "guardado" | "pendiente" | "guardando" | "conflicto" | "error";

export type TableroState = {
  carga: "inicial" | "cargando" | "listo" | "error";
  /** Causa de un fallo de lectura, en lenguaje llano. */
  errorDeCarga: string | null;
  /** La copia que se edita. */
  documento: Tablero | null;
  /** Lo último que R guardó: decide qué bloques se resuelven con la caché de R. */
  guardado: Tablero | null;
  estadoDeGuardado: EstadoDeGuardado;
  /** Causa del último fallo de escritura que no es un conflicto. */
  errorDeGuardado: string | null;
  /** El tablero que se armó con una plantilla, mientras R lo guarda por primera vez. */
  creando: boolean;
  /** Base y preguntas con que calcula el tablero (Empezar, rótulos y categorías de los filtros). */
  fuente: FuenteDelTablero | null;
  cargaDeFuente: "inicial" | "cargando" | "listo" | "error";
  /** Causa de que no haya fuente (sin base analítica, por ejemplo), dicha por R. */
  errorDeFuente: string | null;
  /** El estudio no tiene base analítica preparada (409 `E_TABLERO_SIN_BASE`): tiene su propio estado. */
  sinBase: boolean;
  /** Lo que la plantilla no pudo armar, dicho por R en llano. Se muestra junto al tablero recién armado. */
  avisosDePlantilla: string[];
  /** Pasos de deshacer y rehacer del documento abierto. Se vacía al cargar otro. */
  historial: Historial<Tablero>;
  cargarFuente: () => Promise<void>;
  cargar: () => Promise<void>;
  /**
   * Reemplaza el documento y programa su guardado. Deja un paso de deshacer salvo con
   * `{ historial: false }`. Un documento idéntico (misma referencia) no hace nada: las
   * operaciones de `modelo/operaciones.ts` devuelven el mismo si nada cambió.
   */
  editar: (siguiente: Tablero, opciones?: { historial?: boolean }) => void;
  deshacer: () => void;
  rehacer: () => void;
  /** Mientras dura un arrastre o una edición en sitio no se escribe. */
  pausarGuardado: () => void;
  reanudarGuardado: () => void;
  /** Arma el tablero con una plantilla y lo guarda de inmediato. Devuelve el id de la primera página. */
  crearDesdePlantilla: (clave: string) => Promise<string | null>;
  /** Arma varias plantillas, junta sus páginas y lo guarda de una vez ("Armar automáticamente"). */
  crearArmadoAutomatico: (claves: readonly string[]) => Promise<string | null>;
  guardarAhora: () => Promise<void>;
  /** Tras un conflicto: descarta lo no guardado y lee lo que hay en R. */
  volverACargar: () => Promise<void>;
  /** Proyecto o sesión nuevos: el estado anterior no vale. */
  reiniciar: () => void;
};

export type DependenciasDelTablero = {
  leer: () => Promise<Tablero>;
  guardar: (documento: Tablero, expectedRevision: number) => Promise<Tablero>;
  plantilla: (clave: string) => Promise<PlantillaArmada>;
  fuente: () => Promise<FuenteDelTablero>;
  pausaMs?: number;
};

function causa(error: unknown, defecto: string): string {
  if (error instanceof Error && error.message.trim()) return error.message;
  return defecto;
}

const INICIAL = {
  carga: "inicial" as const,
  errorDeCarga: null,
  documento: null,
  guardado: null,
  estadoDeGuardado: "guardado" as const,
  errorDeGuardado: null,
  creando: false,
  fuente: null,
  cargaDeFuente: "inicial" as const,
  errorDeFuente: null,
  sinBase: false,
  avisosDePlantilla: [] as string[],
  historial: historialVacio<Tablero>(),
};

const esSinBase = (error: unknown) =>
  typeof error === "object" && error !== null && (error as { code?: unknown }).code === "E_TABLERO_SIN_BASE";

export function crearTableroStore(deps: DependenciasDelTablero): UseBoundStore<StoreApi<TableroState>> {
  return create<TableroState>((set, get) => {
    // Un guardado por documento cargado: se rearma al cargar y al volver a cargar.
    let guardado: GuardadoPorLotes | null = null;

    const armarGuardado = (revision: number): GuardadoPorLotes => {
      guardado?.detener();
      guardado = crearGuardadoPorLotes(
        deps.guardar,
        {
          alEmpezar: () => set({ estadoDeGuardado: "guardando", errorDeGuardado: null }),
          alGuardar: (respuesta, enviado) =>
            set((s) => ({
              guardado: respuesta,
              // Si nadie editó durante la escritura, la copia pasa a ser la guardada; si no, conserva
              // lo nuevo con la revisión que R acaba de dar.
              documento: s.documento === enviado ? respuesta : s.documento ? { ...s.documento, revision: respuesta.revision } : respuesta,
              estadoDeGuardado: s.documento === enviado ? "guardado" : "pendiente",
            })),
          alConflicto: () => set({ estadoDeGuardado: "conflicto" }),
          alError: (error) =>
            set({ estadoDeGuardado: "error", errorDeGuardado: causa(error, "No se pudo guardar el tablero.") }),
        },
        { revision, pausaMs: deps.pausaMs },
      );
      return guardado;
    };

    const leer = async () => {
      set({ carga: "cargando", errorDeCarga: null });
      try {
        const documento = await deps.leer();
        armarGuardado(documento.revision);
        set({ carga: "listo", documento, guardado: documento, estadoDeGuardado: "guardado", errorDeGuardado: null, historial: historialVacio() });
      } catch (error) {
        set({ carga: "error", errorDeCarga: causa(error, "No se pudo leer el tablero.") });
      }
    };

    /** Deshacer o rehacer: el paso trae su contenido, con la revisión vigente (la decide R). */
    const restaurar = (paso: (h: Historial<Tablero>, actual: Tablero) => { historial: Historial<Tablero>; estado: Tablero } | null) => {
      const { documento, historial, estadoDeGuardado } = get();
      if (!documento || estadoDeGuardado === "conflicto") return;
      const r = paso(historial, documento);
      if (!r) return;
      const siguiente = { ...r.estado, revision: documento.revision };
      set({ documento: siguiente, historial: r.historial, estadoDeGuardado: "pendiente" });
      (guardado ?? armarGuardado(get().guardado?.revision ?? 0)).programar(siguiente);
    };

    /** Arma un tablero (una plantilla o varias juntas) y lo guarda de inmediato. Devuelve el id de su primera página. */
    const aplicarArmado = async (armar: () => Promise<PlantillaArmada>): Promise<string | null> => {
      set({ creando: true, errorDeGuardado: null });
      try {
        const { documento: crudo, avisos } = await armar();
        // Un tablero nuevo nace con la regla de partida: no oculta cifras y avisa de la base pequeña (sección 11).
        const armado: Tablero = { ...crudo, proteccion: "aviso" };
        // R devuelve la revisión vigente de la sesión: es la que se manda como expected_revision.
        set({ estadoDeGuardado: "guardando" });
        const respuesta = await deps.guardar(armado, armado.revision);
        armarGuardado(respuesta.revision);
        set({
          documento: respuesta,
          guardado: respuesta,
          estadoDeGuardado: "guardado",
          creando: false,
          carga: "listo",
          avisosDePlantilla: avisos.map((a) => a.mensaje),
          historial: historialVacio(),
        });
        return respuesta.paginas[0]?.id ?? null;
      } catch (error) {
        const conflicto = typeof error === "object" && error !== null && (error as { code?: unknown }).code === "E_TABLERO_REVISION";
        set({
          creando: false,
          estadoDeGuardado: conflicto ? "conflicto" : "error",
          errorDeGuardado: conflicto ? null : causa(error, "No se pudo armar el tablero."),
          sinBase: get().sinBase || esSinBase(error),
        });
        return null;
      }
    };

    return {
      ...INICIAL,
      cargar: leer,
      async cargarFuente() {
        set({ cargaDeFuente: "cargando", errorDeFuente: null });
        try {
          set({ fuente: await deps.fuente(), cargaDeFuente: "listo" });
        } catch (error) {
          set({ cargaDeFuente: "error", errorDeFuente: causa(error, "No se pudo leer la base del tablero."), sinBase: esSinBase(error) });
        }
      },
      editar(siguiente, opciones) {
        const { documento, estadoDeGuardado, historial } = get();
        if (estadoDeGuardado === "conflicto" || siguiente === documento) return;
        set({
          documento: siguiente,
          estadoDeGuardado: "pendiente",
          historial: documento && opciones?.historial !== false ? registrar(historial, documento) : historial,
        });
        (guardado ?? armarGuardado(get().guardado?.revision ?? 0)).programar(siguiente);
      },
      deshacer() {
        restaurar(pasoAtras);
      },
      rehacer() {
        restaurar(pasoAdelante);
      },
      pausarGuardado() {
        guardado?.pausar();
      },
      reanudarGuardado() {
        guardado?.reanudar();
      },
      crearDesdePlantilla(clave) {
        return aplicarArmado(async () => deps.plantilla(clave));
      },
      crearArmadoAutomatico(claves) {
        return aplicarArmado(async () => {
          const armados: PlantillaArmada[] = [];
          for (const clave of claves) armados.push(await deps.plantilla(clave));
          const avisos = armados.flatMap((a) => a.avisos).filter((a, i, todos) => todos.findIndex((b) => b.mensaje === a.mensaje) === i);
          return { documento: armarAutomaticamente(armados.map((a) => a.documento)), avisos };
        });
      },
      async guardarAhora() {
        await guardado?.guardarAhora();
      },
      async volverACargar() {
        guardado?.detener();
        guardado = null;
        await leer();
      },
      reiniciar() {
        guardado?.detener();
        guardado = null;
        set({ ...INICIAL });
      },
    };
  });
}

export const useTableroStore = crearTableroStore({
  leer: apiTableroLeer,
  guardar: apiTableroGuardar,
  plantilla: apiTableroPlantilla,
  fuente: apiTableroFuente,
});
