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
  apiTableroLeerConBase,
} from "../../../../api/dashboardTablero";
import { baseDeLaFuente, fijarBase as conBaseFijada } from "../modelo/bases";
import { agregarPagina } from "../modelo/operaciones";
import type { FuenteDelTablero, Tablero, TableroLeido } from "../modelo/tipos";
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
  /** Base y preguntas con que calcula el tablero (biblioteca, rótulos y categorías de los filtros). */
  fuente: FuenteDelTablero | null;
  cargaDeFuente: "inicial" | "cargando" | "listo" | "error";
  /** Causa de que no haya fuente (sin base analítica, por ejemplo), dicha por R. */
  errorDeFuente: string | null;
  /** El estudio no tiene base analítica preparada (409 `E_TABLERO_SIN_BASE`): tiene su propio estado. */
  sinBase: boolean;
  /** Pasos de deshacer y rehacer del documento abierto. Se vacía al cargar otro. */
  historial: Historial<Tablero>;
  /**
   * Base con que el motor calcula el documento (contrato E3, 15.2): la que fija el documento o, sin fijar, la
   * activa de Analítica. `null` con un motor anterior a las varias bases.
   */
  baseActiva: string | null;
  /** El estudio tiene más de una base y el documento leído no fijaba la suya. */
  baseSinFijar: boolean;
  /** Bases que el documento nombra y el estudio ya no tiene. */
  basesFaltantes: string[];
  cargarFuente: () => Promise<void>;
  /** Pide la fuente de las bases que todavía no llegaron (`?bases=`) y la suma a `fuente.por_base`. */
  asegurarBases: (bases: readonly string[]) => Promise<void>;
  /** Fija la base predeterminada del tablero y la guarda. */
  fijarBase: (base: string) => void;
  /**
   * La base activa o la configuración de Analítica cambiaron fuera del tablero: vuelve a leer la fuente y con
   * qué base calcula el documento, sin tocar lo que se está editando.
   */
  refrescarBase: () => Promise<void>;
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
  /**
   * Un tablero sin páginas recibe la primera, vacía, sin paso de deshacer: Diseño abre siempre en un lienzo. No se
   * escribe ni marca cambios: se guarda con la primera edición. Devuelve el id de la primera página (la que ya había o la nueva), o `null` si no hay documento que editar.
   */
  crearPrimeraPagina: () => string | null;
  guardarAhora: () => Promise<void>;
  /** Tras un conflicto: descarta lo no guardado y lee lo que hay en R. */
  volverACargar: () => Promise<void>;
  /** Proyecto o sesión nuevos: el estado anterior no vale. */
  reiniciar: () => void;
};

export type DependenciasDelTablero = {
  /** El documento solo o con el estado de su base (`apiTableroLeerConBase`). */
  leer: () => Promise<Tablero | TableroLeido>;
  guardar: (documento: Tablero, expectedRevision: number) => Promise<Tablero>;
  fuente: (bases?: readonly string[]) => Promise<FuenteDelTablero>;
  pausaMs?: number;
};

function causa(error: unknown, defecto: string): string {
  // El cliente añade " · E_CODIGO" al mensaje: el código no es texto para quien lee.
  if (error instanceof Error && error.message.trim()) return error.message.replace(/ \u00b7 E_[A-Z0-9_]+$/, "");
  return defecto;
}

const INICIAL = {
  carga: "inicial" as const,
  errorDeCarga: null,
  documento: null,
  guardado: null,
  estadoDeGuardado: "guardado" as const,
  errorDeGuardado: null,
  fuente: null,
  cargaDeFuente: "inicial" as const,
  errorDeFuente: null,
  sinBase: false,
  historial: historialVacio<Tablero>(),
  baseActiva: null as string | null,
  baseSinFijar: false,
  basesFaltantes: [] as string[],
};

/**
 * La base con que calcula el tablero cuando el documento no fija la suya: la que dijo `GET /tablero` o, con
 * un motor que no la dice, la de la fuente. Una sola regla para todas las pantallas.
 */
export function baseActivaDe(s: Pick<TableroState, "baseActiva" | "fuente">): string | null {
  return s.baseActiva ?? (s.fuente ? baseDeLaFuente(s.fuente) : null);
}

const esLeido = (x: Tablero | TableroLeido): x is TableroLeido => "documento" in x;

const esSinBase = (error: unknown) =>
  typeof error === "object" && error !== null && (error as { code?: unknown }).code === "E_TABLERO_SIN_BASE";

export function crearTableroStore(deps: DependenciasDelTablero): UseBoundStore<StoreApi<TableroState>> {
  return create<TableroState>((set, get) => {
    // Un guardado por documento cargado: se rearma al cargar y al volver a cargar.
    let guardado: GuardadoPorLotes | null = null;
    // Bases cuya fuente ya se pidió y no llegó todavía.
    const pidiendo = new Set<string>();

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
        const leido = await deps.leer();
        // Las posiciones se abren como se guardaron, con sus huecos: la página se compacta solo con "Acomodar".
        const documento = esLeido(leido) ? leido.documento : leido;
        armarGuardado(documento.revision);
        set({
          carga: "listo",
          documento,
          guardado: documento,
          estadoDeGuardado: "guardado",
          errorDeGuardado: null,
          historial: historialVacio(),
          baseActiva: esLeido(leido) ? leido.base_predeterminada : null,
          baseSinFijar: esLeido(leido) && leido.base_sin_fijar,
          basesFaltantes: esLeido(leido) ? leido.bases_faltantes : [],
        });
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
      async asegurarBases(bases) {
        const { fuente } = get();
        if (!fuente) return;
        const faltan = bases.filter((b) => b && !(b in fuente.por_base) && !pidiendo.has(b));
        if (!faltan.length) return;
        for (const b of faltan) pidiendo.add(b);
        try {
          const otra = await deps.fuente(faltan);
          const vigente = get().fuente;
          // Otro proyecto o una fuente nueva: lo pedido ya no vale.
          if (vigente === fuente) set({ fuente: { ...fuente, por_base: { ...fuente.por_base, ...otra.por_base } } });
          else if (vigente) set({ fuente: { ...vigente, por_base: { ...otra.por_base, ...vigente.por_base } } });
        } catch (error) {
          // La base queda sin fuente: quien la muestra dice que no se pudo leer y deja reintentar.
          if (typeof console !== "undefined") console.warn("[tablero] no se pudo leer la fuente de una base:", error);
        } finally {
          for (const b of faltan) pidiendo.delete(b);
        }
      },
      async refrescarBase() {
        pidiendo.clear();
        const fuente = get().cargarFuente();
        try {
          const leido = await deps.leer();
          if (esLeido(leido)) set({ baseActiva: leido.base_predeterminada, baseSinFijar: leido.base_sin_fijar, basesFaltantes: leido.bases_faltantes });
        } catch {
          // La lectura del documento falló: la fuente nueva basta para no mostrar cifras de la base anterior.
        }
        await fuente;
      },
      fijarBase(base) {
        const { documento } = get();
        if (!documento) return;
        get().editar(conBaseFijada(documento, base));
        set({ baseActiva: base, baseSinFijar: false });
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
      crearPrimeraPagina() {
        const { documento, estadoDeGuardado } = get();
        if (!documento) return null;
        if (documento.paginas.length) return documento.paginas[0].id;
        if (estadoDeGuardado === "conflicto") return null;
        // Abrir Diseño es leer: la página de partida vive en la copia y no se escribe hasta la primera edición del
        // usuario, que la guarda junto con su cambio. Escribirla aquí marcaba el proyecto "sin guardar" al abrirlo.
        // Su id no depende del azar, para que la dirección (`pestana=`) siga valiendo al volver sin haberla guardado.
        const { documento: siguiente, id } = agregarPagina(documento, undefined, () => 0);
        set({ documento: siguiente });
        return id;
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
  leer: apiTableroLeerConBase,
  guardar: apiTableroGuardar,
  fuente: apiTableroFuente,
});
