import { useEffect, useRef } from "react";
import {
  apiAnaliticaConfigGet,
  apiAnaliticaConfigPut,
} from "../../api/client";
import { useSession } from "../../lib/SessionContext";
import { ESPERA_DE_GUARDADO_MS, reportarGuardado } from "../../lib/guardadoDeModulos";
import { registerPendingFlush } from "../../lib/pendingFlushRegistry";
import { useAnaliticaStore, AnaliticaConfig, DEFAULT_CONFIG, normalizeCrucesVars, coerceOrdenCategorias, coerceListasOrdinales, coerceOrdenTablas } from "./store";

// Misma mecánica que el autosave de RespuestasCodificador en Fase 3:
// - Al montar, hidrata desde backend con merge sobre DEFAULT_CONFIG (por si
//   el schema creció y el backend tiene una versión vieja, los defaults
//   nuevos aparecen y no se crashea nada).
// - Cualquier cambio en `config` (marcado con `dirty:true` por los setters)
//   agenda un POST /api/analitica/config con la espera común de la app.
// - Tras guardar exitosamente, markClean para que el UI pueda reflejar
//   "Guardado ✓".
// - Si hay un `.pulso` abierto, el backend marca el proyecto como pendiente;
//   el archivo se escribe solo cuando el usuario guarda explícitamente.

// Esperas entre reintentos de la lectura, como en Gráficos.
const REINTENTOS_DE_LECTURA_MS = [2000, 5000, 10000, 15000];

// Guardado en vuelo: quien guarda el proyecto lo espera en vez de mandar otro igual.
let enVuelo: Promise<void> | null = null;

/**
 * Guarda la configuración si hay un cambio pendiente. La usan la espera, la salida del módulo y el guardado
 * del proyecto. Rechaza si el motor no la recibió; la causa queda en el store.
 */
export async function guardarAnaliticaPendiente(): Promise<void> {
  if (enVuelo) await enVuelo.catch(() => undefined);
  const { hydrated, dirty, config: enviada, markClean, setErrorGuardado } = useAnaliticaStore.getState();
  if (!hydrated || !dirty) return;
  const envio = (async () => {
    try {
      await apiAnaliticaConfigPut(enviada);
      window.dispatchEvent(new Event("pulso:project-status-changed"));
      // Limpio solo si nada cambió mientras el guardado estaba en vuelo: el cambio nuevo tiene su propia espera.
      if (useAnaliticaStore.getState().config === enviada) markClean();
      setErrorGuardado(null);
    } catch (e) {
      // El fallo queda en el store para que la pantalla lo diga; el próximo cambio, o "Reintentar", vuelve a guardar.
      setErrorGuardado(e instanceof Error ? e.message : String(e));
      throw e;
    }
  })();
  enVuelo = envio;
  try {
    await envio;
  } finally {
    if (enVuelo === envio) enVuelo = null;
  }
}

useAnaliticaStore.subscribe(({ hydrated, dirty, errorGuardado }) => {
  reportarGuardado("Analítica", !hydrated ? null : errorGuardado ? "error" : dirty ? "guardando" : null, guardarAnaliticaPendiente, errorGuardado ?? "");
});

function mergeWithDefaults(remote: unknown): AnaliticaConfig {
  if (!remote || typeof remote !== "object") return DEFAULT_CONFIG;
  const r = remote as Partial<AnaliticaConfig> & {
    cruces?: { cruces_vars?: unknown };
    bases?: Partial<AnaliticaConfig["bases"]>;
    datos?: Partial<AnaliticaConfig["datos"]>;
  };
  // Shallow-merge por sección para tolerar schemas parciales / versiones
  // viejas. No merge recursivo — si el backend no trajo `cruces`, usamos
  // el default completo.
  // Migración v1 → v2: si no vino `bases` en la config, se crea con
  // defaults. Si vino parcial, se shallow-mergea por sub-formato (sav/csv/xlsx).
  const basesRemote: Partial<AnaliticaConfig["bases"]> = r.bases ?? {};
  return {
    ...DEFAULT_CONFIG,
    ...r,
    // Siempre forzamos la versión actual tras el merge (es lo que persiste
    // al backend). Migración v4/v5: `orden_categorias` y `listas_ordinales`
    // con coerción defensiva; v6: orden de tablas por la regla de Gráficos.
    version: 6,
    orden_categorias: coerceOrdenCategorias(r.orden_categorias),
    listas_ordinales: coerceListasOrdinales(r.listas_ordinales),
    fuente_preferida:
      r.fuente_preferida === "originales" || r.fuente_preferida === "adaptados"
        ? r.fuente_preferida
        : "adaptados",
    variables_excluidas: Array.isArray(r.variables_excluidas) ? r.variables_excluidas : [],
    // Contrato con el backend: ausente/no-boolean = color signature activa.
    color_recodificaciones:
      typeof r.color_recodificaciones === "boolean" ? r.color_recodificaciones : true,
    datos: {
      variable_labels:
        r.datos?.variable_labels && typeof r.datos.variable_labels === "object" && !Array.isArray(r.datos.variable_labels)
          ? (r.datos.variable_labels as AnaliticaConfig["datos"]["variable_labels"])
          : {},
      value_labels:
        r.datos?.value_labels && typeof r.datos.value_labels === "object" && !Array.isArray(r.datos.value_labels)
          ? (r.datos.value_labels as AnaliticaConfig["datos"]["value_labels"])
          : {},
    },
    codebook: { ...DEFAULT_CONFIG.codebook, ...(r.codebook ?? {}) },
    frecuencias: {
      ...DEFAULT_CONFIG.frecuencias,
      ...(r.frecuencias ?? {}),
      orden: coerceOrdenTablas(r.frecuencias?.orden, (r as { version?: unknown }).version),
    },
    cruces: {
      ...DEFAULT_CONFIG.cruces,
      ...(r.cruces ?? {}),
      // Migración v1 (string[]) → v2 ({name,excluidas}[]). Acepta ambos.
      cruces_vars: normalizeCrucesVars((r.cruces as { cruces_vars?: unknown })?.cruces_vars),
      orden: coerceOrdenTablas(r.cruces?.orden, (r as { version?: unknown }).version),
      brecha: { ...DEFAULT_CONFIG.cruces.brecha, ...(r.cruces?.brecha ?? {}) },
      semaforo: { ...DEFAULT_CONFIG.cruces.semaforo, ...(r.cruces?.semaforo ?? {}) },
    },
    bases: {
      sav:  { ...DEFAULT_CONFIG.bases.sav,  ...(basesRemote.sav  ?? {}) },
      csv:  { ...DEFAULT_CONFIG.bases.csv,  ...(basesRemote.csv  ?? {}) },
      xlsx: { ...DEFAULT_CONFIG.bases.xlsx, ...(basesRemote.xlsx ?? {}) },
      // overrides roundtripea tal cual; solo sanity-check que sea un
      // objeto. Si es null/undefined/array, caemos a {}.
      overrides:
        basesRemote.overrides && typeof basesRemote.overrides === "object" && !Array.isArray(basesRemote.overrides)
          ? (basesRemote.overrides as AnaliticaConfig["bases"]["overrides"])
          : {},
    },
    dimensiones: {
      ...DEFAULT_CONFIG.dimensiones,
      ...(r.dimensiones ?? {}),
      semaforo: {
        ...DEFAULT_CONFIG.dimensiones.semaforo,
        ...(r.dimensiones?.semaforo ?? {}),
        colores: {
          ...DEFAULT_CONFIG.dimensiones.semaforo.colores,
          ...(r.dimensiones?.semaforo?.colores ?? {}),
        },
      },
      radar: { ...DEFAULT_CONFIG.dimensiones.radar, ...(r.dimensiones?.radar ?? {}) },
      labels_indicadores: r.dimensiones?.labels_indicadores ?? {},
    },
  };
}

export function useAnaliticaAutosave() {
  const { sessionId } = useSession();
  const config = useAnaliticaStore((s) => s.config);
  const dirty = useAnaliticaStore((s) => s.dirty);
  const hydrated = useAnaliticaStore((s) => s.hydrated);
  const hydrate = useAnaliticaStore((s) => s.hydrate);
  const reintentos = useAnaliticaStore((s) => s.reintentosGuardado);
  const timer = useRef<number | null>(null);

  // 1) Hidratación inicial + re-hidratación al cambiar de sesión o base
  // activa. En independent_siblings el backend sirve una config distinta
  // por base; al cambiar cancelamos autosaves pendientes de la base anterior.
  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    let reintento: number | null = null;
    let lectura = 0;

    async function hydrateFromBackend(intento = 0) {
      if (cancelled) return;
      const esta = ++lectura;
      const vigente = () => !cancelled && esta === lectura;
      try {
        const r = await apiAnaliticaConfigGet();
        if (!vigente()) return;
        useAnaliticaStore.setState({ errorLectura: null });
        hydrate(mergeWithDefaults(r.config));
      } catch (e) {
        if (!vigente()) return;
        // Nunca se hidrata con los valores iniciales ante un fallo: el primer cambio los guardaba encima de la
        // configuración del estudio. Sin hidratar, los controles y el guardado quedan detenidos hasta leerla.
        useAnaliticaStore.setState({ errorLectura: e instanceof Error ? e.message : String(e) });
        const espera = REINTENTOS_DE_LECTURA_MS[Math.min(intento, REINTENTOS_DE_LECTURA_MS.length - 1)];
        reintento = window.setTimeout(() => { void hydrateFromBackend(intento + 1); }, espera);
      }
    }
    // Salir de Analítica y volver antes de que termine su guardado: se lee después de guardar.
    async function leerTrasGuardar() {
      if (enVuelo) await enVuelo.catch(() => undefined);
      await hydrateFromBackend();
    }

    // El store es global: al volver a Analítica, o con otro proyecto abierto,
    // conserva la config de la visita anterior —que Carga pudo cambiar, p. ej.
    // al declarar el origen de una base (ADR 0100)—. Hasta que llegue la
    // vigente no cuenta como hidratada.
    useAnaliticaStore.setState({ hydrated: false, errorLectura: null });
    void leerTrasGuardar();

    function rehydrateScopedConfig() {
      if (timer.current) window.clearTimeout(timer.current);
      if (reintento) window.clearTimeout(reintento);
      // La config en memoria es la de la base anterior: mientras llega la nueva
      // no está hidratada. Sin esto las pestañas seguían pintando —y la
      // readiness publicando— las exclusiones de la otra base (U6).
      useAnaliticaStore.setState({ hydrated: false });
      void hydrateFromBackend();
    }
    window.addEventListener("pulso:session-changed", rehydrateScopedConfig);
    window.addEventListener("pulso:active-base-changed", rehydrateScopedConfig);
    return () => {
      cancelled = true;
      if (timer.current) window.clearTimeout(timer.current);
      if (reintento) window.clearTimeout(reintento);
      window.removeEventListener("pulso:session-changed", rehydrateScopedConfig);
      window.removeEventListener("pulso:active-base-changed", rehydrateScopedConfig);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId || !hydrated || !dirty) return;
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      guardarAnaliticaPendiente().catch(() => undefined);
    }, ESPERA_DE_GUARDADO_MS);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [config, dirty, hydrated, reintentos, sessionId]);

  // Guardar el proyecto adelanta el cambio pendiente, y salir de Analítica lo guarda sin esperar. Se
  // desregistra al terminar: un guardado del proyecto inmediato todavía lo espera.
  useEffect(() => {
    if (!sessionId) return;
    const soltar = registerPendingFlush(guardarAnaliticaPendiente, "Analítica");
    return () => {
      guardarAnaliticaPendiente()
        // El fallo queda en el indicador del proyecto, con Reintentar.
        .catch(() => undefined)
        .finally(soltar);
    };
  }, [sessionId]);
}
