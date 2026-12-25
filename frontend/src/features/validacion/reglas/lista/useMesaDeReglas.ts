/**
 * Lo que la mesa de Reglas lee y guarda (plan de fidelidad, rebanada V1).
 *
 * Lee de una vez el catálogo de reglas (M3), las reglas propias (para
 * editarlas en su panel), las sugeridas, la cola de Hallazgos (para la franja),
 * las preguntas fuera de la auditoría y el inventario de la base (las preguntas
 * del panel de regla). Después de guardar algo vuelve a leer todo: lo que se ve
 * es lo que el motor tiene, sin cambios optimistas que reconciliar.
 *
 * Lo que se guarda es lo mismo que guardaban las vistas anteriores
 * (`tabs/ReglasCustomTab.tsx`, `instrumento/useInstrumento.ts`), con los mismos
 * clientes y los mismos cuerpos. Lo nuevo es activar o desactivar una regla
 * del formulario desde la lista, por la ruta que ya existía (`PATCH
 * .../instrumento/regla/<id>/activa`), y "Auditar", que lanza la auditoría
 * completa (`POST /auditoria`) en lugar de solo las reglas propias.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  apiV2InstrumentoReglaToggleActiva,
  apiV2InstrumentoVariablesExcluidas,
  apiV2InstrumentoVariablesExcluidasSave,
  apiV2Limpieza,
  apiV2ReglasCustomCreate,
  apiV2ReglasCustomDelete,
  apiV2ReglasCustomList,
  apiV2ReglasCustomSemillas,
  apiV2ReglasCustomUpdate,
} from "../../../../api/client";
import { apiAuditar, normalizarCifrasHallazgos } from "../../../../api/validacionAuditoria";
import { pedirCatalogoCompleto, type CatalogoDeReglas } from "../../../../api/validacionCatalogo";
import { avisarConDeshacer } from "../../../../components/avisoConDeshacer";
import { useJob } from "../../../../hooks/useJob";
import { pedirInventario } from "../../inventarioDeBase";
import { useValidacionStore } from "../../store";
import type {
  ExploradorVariablesList,
  InstrumentoVariablesExcluidas,
  LimpiezaSummary,
  ReglaCustom,
  ReglaSemilla,
} from "../../types";
import { comoCuerpoDelCliente } from "../tiposDelMotor";
import { sinLaSugeridaAnadida } from "./modeloRecomendador";
import type { ReglaPropiaAGuardar } from "../tiposDelMotor";

import type { CatalogoCompleto, ReglaDelCatalogo } from "./modeloCatalogo";

/** El rótulo de espera mientras se lee el plan del formulario y su catálogo. */
export const LEYENDO_EL_PLAN = "Leyendo el plan del formulario";
/**
 * El rótulo de espera entre el fin de la auditoría y el catálogo nuevo (QA 5,
 * H13): sin él la franja volvía un momento a "La base todavía no se auditó",
 * que es lo que decía el catálogo de antes.
 */
export const LEYENDO_LA_AUDITORIA = "Leyendo los resultados de la auditoría";

export type LecturaDeReglas =
  | { fase: "cargando" }
  | { fase: "error"; mensaje: string }
  | {
      fase: "lista";
      catalogo: CatalogoCompleto;
      /** La lectura del catálogo que usa el panel de regla. */
      catalogoDelPanel: CatalogoDeReglas;
    };

/**
 * Lo que acompaña al catálogo y llega por su cuenta: `undefined` mientras no
 * llega, `null` si falló. Ninguna de estas lecturas detiene la mesa: sin la
 * cola, la franja se queda sin la parte de Hallazgos; sin las propias, no se
 * pueden editar; sin el inventario, el panel toma las preguntas del catálogo.
 */
export type ComplementosDeReglas = {
  propias?: ReglaCustom[] | null;
  semillas?: ReglaSemilla[] | null;
  limpieza?: LimpiezaSummary | null;
  excluidas?: InstrumentoVariablesExcluidas | null;
  /** `null` también sin respuestas (409 `E_NO_DATA_INST`). */
  inventario?: ExploradorVariablesList | null;
};

/** Quién lanzó la auditoría: desde el panel, al terminar lleva a Hallazgos. */
export type OrigenDeAuditoria = "cabecera" | "panel";

export function useMesaDeReglas({ alTerminarAuditoriaDelPanel }: { alTerminarAuditoriaDelPanel: () => void }) {
  const baseNombre = useValidacionStore((s) => s.baseNombre);
  const version = useValidacionStore((s) => s.version);
  const [lectura, setLectura] = useState<LecturaDeReglas>({ fase: "cargando" });
  const [complementos, setComplementos] = useState<ComplementosDeReglas>({});
  const [ocupado, setOcupado] = useState("");
  const [error, setError] = useState("");
  const [trabajo, setTrabajo] = useState<{ id: string; origen: OrigenDeAuditoria } | null>(null);
  // Deshacer desde otra pestaña de Validación: esta ya no está, y se vuelve a leer la que esté abierta.
  const montado = useRef(true);
  useEffect(() => {
    montado.current = true;
    return () => { montado.current = false; };
  }, []);
  const secuencia = useRef(0);
  const alTerminarRef = useRef(alTerminarAuditoriaDelPanel);
  alTerminarRef.current = alTerminarAuditoriaDelPanel;

  const recargar = useCallback(async () => {
    const pedido = ++secuencia.current;
    // El catálogo va primero: el motor atiende los pedidos en orden y es lo
    // único que la mesa espera. Pedido al final, quedaba detrás de las cinco
    // lecturas que lo acompañan (ítem 26).
    const catalogoPedido = pedirCatalogoCompleto(baseNombre);
    // Cada complemento entra cuando llega, si sigue siendo de esta lectura.
    const complemento = <K extends keyof ComplementosDeReglas>(clave: K, promesa: Promise<ComplementosDeReglas[K]>) => {
      promesa.then(
        (valor) => {
          if (pedido === secuencia.current) setComplementos((c) => ({ ...c, [clave]: valor }));
        },
        () => {
          if (pedido === secuencia.current) setComplementos((c) => ({ ...c, [clave]: null }));
        },
      );
    };
    complemento("propias", apiV2ReglasCustomList(baseNombre).then((l) => l.reglas));
    complemento("semillas", apiV2ReglasCustomSemillas(baseNombre).then((r) => r.semillas ?? []));
    complemento("limpieza", apiV2Limpieza(baseNombre));
    complemento("excluidas", apiV2InstrumentoVariablesExcluidas(baseNombre));
    complemento("inventario", pedirInventario(baseNombre));
    try {
      const catalogo = await catalogoPedido;
      if (pedido !== secuencia.current) return;
      setLectura({ fase: "lista", catalogo: catalogo.completo, catalogoDelPanel: catalogo.ligero });
    } catch (e) {
      if (pedido !== secuencia.current) return;
      setLectura({ fase: "error", mensaje: (e as Error).message });
    }
  }, [baseNombre]);

  useEffect(() => {
    setLectura({ fase: "cargando" });
    setComplementos({});
    setTrabajo(null);
    void recargar();
  }, [recargar, version]);

  const avisarYReleer = useCallback((hecho: string, revertir: () => Promise<unknown>) => {
    avisarConDeshacer(hecho, async () => {
      await revertir();
      if (montado.current) await recargar();
      else useValidacionStore.getState().bumpVersion();
    });
  }, [recargar]);

  /** Corre una escritura con su rótulo de espera y, al terminar, vuelve a leer la mesa. */
  const escribir = useCallback(
    async (rotulo: string, accion: () => Promise<unknown>, vuelta?: { hecho: string; revertir: () => Promise<unknown> }) => {
      setOcupado(rotulo);
      setError("");
      try {
        await accion();
        await recargar();
        if (vuelta) avisarYReleer(vuelta.hecho, vuelta.revertir);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setOcupado("");
      }
    },
    [avisarYReleer, recargar],
  );

  /**
   * "Leer el formulario" (o "Aplicar y reconstruir el plan"): construye el plan
   * y vuelve a leer la mesa bajo un solo rótulo de espera. El rótulo dura hasta
   * que llega el catálogo nuevo; antes se soltaba al responder el POST y la
   * mesa seguía mostrando el catálogo sin plan como si fuera el vigente.
   */
  const leerFormulario = useCallback(
    (construir: () => Promise<unknown>) => escribir(LEYENDO_EL_PLAN, construir),
    [escribir],
  );

  /** Activa o desactiva una regla: las propias por su PUT, las del formulario y del operativo por su PATCH. */
  const alternarActiva = useCallback(
    (regla: ReglaDelCatalogo, activa: boolean, motivo?: string) => {
      const hecho = `Regla ${activa ? "activada" : "desactivada"}: ${regla.nombre}`;
      if (regla.origen === "propia") {
        return escribir(activa ? "Activando la regla" : "Desactivando la regla", () =>
          apiV2ReglasCustomUpdate(regla.id, { activa }, baseNombre),
        { hecho, revertir: () => apiV2ReglasCustomUpdate(regla.id, { activa: !activa }, baseNombre) });
      }
      const id = regla.id_motor;
      if (!id) return Promise.resolve();
      return escribir(activa ? "Activando la regla" : "Desactivando la regla", () =>
        apiV2InstrumentoReglaToggleActiva(id, activa, baseNombre, motivo),
      { hecho, revertir: () => apiV2InstrumentoReglaToggleActiva(id, !activa, baseNombre, regla.motivo_desactivada ?? undefined) });
    },
    [baseNombre, escribir],
  );

  const eliminarPropia = useCallback(
    (id: string) => {
      const regla = complementos.propias?.find((r) => r.id === id);
      return escribir("Eliminando la regla", () => apiV2ReglasCustomDelete(id, baseNombre),
        regla && { hecho: `Regla eliminada: ${regla.nombre}`, revertir: () => apiV2ReglasCustomCreate(regla, baseNombre) });
    },
    [baseNombre, complementos.propias, escribir],
  );

  /** Excluir pide el motivo y lo manda solo para la que se agrega; reponer no lo pide (vara V5). */
  const excluirPregunta = useCallback(
    (variable: string, excluir: boolean, motivo?: string) => {
      const actuales = complementos.excluidas?.variables ?? [];
      const motivoPrevio = complementos.excluidas?.motivos?.[variable]?.motivo;
      const siguientes = excluir
        ? [...new Set([...actuales, variable])]
        : actuales.filter((v) => v !== variable);
      return escribir(excluir ? "Dejando la pregunta fuera de la auditoría" : "Devolviendo la pregunta a la auditoría", () =>
        apiV2InstrumentoVariablesExcluidasSave(siguientes, baseNombre, excluir && motivo ? { [variable]: motivo } : undefined),
      {
        hecho: excluir ? `${variable} quedó fuera de la auditoría` : `${variable} volvió a la auditoría`,
        revertir: () => apiV2InstrumentoVariablesExcluidasSave(
          actuales, baseNombre, !excluir && motivoPrevio ? { [variable]: motivoPrevio } : undefined),
      });
    },
    [baseNombre, complementos.excluidas, escribir],
  );

  const auditar = useCallback(
    async (origen: OrigenDeAuditoria = "cabecera") => {
      setError("");
      try {
        const lanzada = await apiAuditar(baseNombre);
        setTrabajo({ id: lanzada.job_id, origen });
      } catch (e) {
        setError((e as Error).message);
      }
    },
    [baseNombre],
  );

  /**
   * Guardar desde el panel de regla: el mismo PUT o POST de antes y, si se pide,
   * la auditoría. Creada desde una sugerida, la sugerida deja de ofrecerse en
   * cuanto se guarda (X5, H9), sin esperar a que se vuelvan a leer.
   */
  const guardarDesdeElPanel = useCallback(
    async (
      cuerpo: ReglaPropiaAGuardar,
      { auditar: conAuditoria, sugerida = null }: { auditar: boolean; sugerida?: ReglaSemilla | null },
    ) => {
      const payload = comoCuerpoDelCliente(cuerpo);
      setOcupado("Guardando la regla");
      try {
        const previa = complementos.propias?.find((r) => r.id === payload.id);
        let creada = "";
        if (payload.id) await apiV2ReglasCustomUpdate(payload.id, payload, baseNombre);
        else {
          creada = (await apiV2ReglasCustomCreate(payload, baseNombre)).regla.id;
          if (sugerida) {
            setComplementos((c) => (c.semillas ? { ...c, semillas: sinLaSugeridaAnadida(c.semillas, sugerida) } : c));
          }
        }
        if (conAuditoria) {
          const lanzada = await apiAuditar(baseNombre);
          setTrabajo({ id: lanzada.job_id, origen: "panel" });
        }
        await recargar();
        if (creada || previa) {
          avisarYReleer(`Regla ${creada ? "creada" : "guardada"}: ${payload.nombre}`, () =>
            (previa ? apiV2ReglasCustomUpdate(previa.id, previa, baseNombre) : apiV2ReglasCustomDelete(creada, baseNombre)));
        }
      } finally {
        setOcupado("");
      }
    },
    [avisarYReleer, baseNombre, complementos.propias, recargar],
  );

  // El trabajo de la auditoría: al terminar se vuelve a leer la mesa (o, desde el panel, se va a Hallazgos).
  const job = useJob<unknown>(trabajo?.id ?? null);
  const estadoDelTrabajo = job.snapshot?.status ?? null;
  const fallaDelTrabajo = job.error;
  useEffect(() => {
    if (!trabajo) return;
    if (estadoDelTrabajo === "done") {
      const origen = trabajo.origen;
      setTrabajo(null);
      if (origen === "panel") alTerminarRef.current();
      else {
        // La cola de antes no es la de esta auditoría: la franja la da por leer hasta que llegue (X5, H6).
        setComplementos((c) => ({ ...c, limpieza: undefined }));
        setOcupado(LEYENDO_LA_AUDITORIA);
        void recargar().finally(() => setOcupado((o) => (o === LEYENDO_LA_AUDITORIA ? "" : o)));
      }
      return;
    }
    if (estadoDelTrabajo === "error" || estadoDelTrabajo === "cancelled" || fallaDelTrabajo) {
      setTrabajo(null);
      if (estadoDelTrabajo === "error") {
        const detalle = job.snapshot?.error;
        setError(typeof detalle === "string" && detalle ? detalle : "La auditoría no terminó.");
      } else if (fallaDelTrabajo) {
        setError(fallaDelTrabajo);
      }
    }
  }, [estadoDelTrabajo, fallaDelTrabajo, job.snapshot?.error, recargar, trabajo]);

  const nCasosAuditados = normalizarCifrasHallazgos(complementos.limpieza?.cifras_hallazgos)?.n_casos_evaluados ?? null;

  return {
    baseNombre,
    lectura,
    complementos,
    ocupado,
    error,
    setError,
    recargar,
    leerFormulario,
    leyendoPlan: ocupado === LEYENDO_EL_PLAN,
    alternarActiva,
    eliminarPropia,
    excluirPregunta,
    auditar,
    guardarDesdeElPanel,
    trabajo,
    cancelarAuditoria: job.cancel,
    nCasosAuditados,
  };
}

export type MesaDeReglas = ReturnType<typeof useMesaDeReglas>;
