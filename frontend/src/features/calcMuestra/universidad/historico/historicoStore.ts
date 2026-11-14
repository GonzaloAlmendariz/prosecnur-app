/**
 * Estado UI del histórico con varios estudios (ADR 0146).
 *
 * El estado duro vive en el motor; este store guarda la última lectura de
 * `GET /historico` y, tras una mutación, lo que la respuesta trae del state
 * (la copia del estudio de referencia y el estado de aulas). La página
 * contenedora carga ese state una vez y no se entera de las mutaciones de esta
 * pestaña: `useHistoricoVigente` entrega a la mesa la versión más nueva hasta
 * que la página traiga otra (un cambio de identidad en sus props descarta la
 * de aquí, porque la de la página ya es posterior).
 */
import { useEffect } from "react";
import { create } from "zustand";
import type { CalcMuestraAulasState, CalcMuestraReferenciaAsistencia } from "../../../../api/calcMuestra";
import {
  apiCalcMuestraHistorico,
  type CalcMuestraHistorico,
  type CalcMuestraHistoricoMutacion,
} from "../../../../api/calcMuestraHistorico";

type Origen = {
  referencia: CalcMuestraReferenciaAsistencia | null;
  aulas: CalcMuestraAulasState | null;
};

type HistoricoStore = {
  historico: CalcMuestraHistorico | null;
  /** Ya se preguntó al motor (con o sin éxito): sin esto, `null` se lee como "no hay estudios". */
  consultado: boolean;
  error: string | null;
  /** Acción en curso, para deshabilitar controles. */
  ocupado: string | null;
  origen: Origen | null;
  /** Lo que trajo la última mutación, mientras la página no traiga algo posterior. */
  posterior: Origen | null;
  /** Estudio cuya lectura se muestra (selector "Estudio"); `null` es el de referencia. */
  lecturaId: string | null;
  setLecturaId: (id: string | null) => void;
  /** Asistente "Agregar estudio anterior" abierto (panel en línea, no superpuesto). */
  agregarAbierto: boolean;
  setAgregarAbierto: (abierto: boolean) => void;
  registrarOrigen: (origen: Origen) => void;
  cargar: () => Promise<void>;
  aplicarMutacion: (m: CalcMuestraHistoricoMutacion) => void;
  setOcupado: (accion: string | null) => void;
};

let pedidoVigente = 0;

export const useHistoricoStore = create<HistoricoStore>()((set, get) => ({
  historico: null,
  consultado: false,
  error: null,
  ocupado: null,
  origen: null,
  posterior: null,
  lecturaId: null,
  setLecturaId: (id) => set({ lecturaId: id }),
  agregarAbierto: false,
  setAgregarAbierto: (abierto) => set({ agregarAbierto: abierto }),
  registrarOrigen: (origen) => {
    const actual = get().origen;
    if (actual && actual.referencia === origen.referencia && actual.aulas === origen.aulas) return;
    set({ origen, posterior: null });
  },
  cargar: async () => {
    const pedido = ++pedidoVigente;
    try {
      const historico = await apiCalcMuestraHistorico();
      if (pedido !== pedidoVigente) return;
      set({ historico, consultado: true, error: null });
    } catch (e) {
      if (pedido !== pedidoVigente) return;
      set({ consultado: true, error: e instanceof Error ? e.message : "No se pudo leer el histórico." });
    }
  },
  aplicarMutacion: (m) => {
    // Una lectura en vuelo es anterior a esta mutación: se descarta.
    pedidoVigente += 1;
    set({
      historico: m.historico,
      consultado: true,
      error: null,
      posterior: { referencia: m.referencia_asistencia, aulas: m.aulas ?? get().origen?.aulas ?? null },
    });
  },
  setOcupado: (accion) => set({ ocupado: accion }),
}));

/** Lo que la mesa debe usar: lo posterior de una mutación o lo que trae la página. */
export function vigenteTrasHistorico(origen: Origen, posterior: Origen | null): Origen {
  return posterior ?? origen;
}

/**
 * La referencia y el estado de aulas vigentes para la mesa, y la lectura del
 * histórico, que se repite cuando la página trae otra referencia, otro marco u
 * otra configuración de aulas.
 */
export function useHistoricoVigente(
  referencia: CalcMuestraReferenciaAsistencia | null,
  aulas: CalcMuestraAulasState | null,
): Origen {
  const registrarOrigen = useHistoricoStore((s) => s.registrarOrigen);
  const cargar = useHistoricoStore((s) => s.cargar);
  const origen = useHistoricoStore((s) => s.origen);
  const posterior = useHistoricoStore((s) => s.posterior);
  useEffect(() => {
    registrarOrigen({ referencia, aulas });
  }, [aulas, referencia, registrarOrigen]);
  const llave = [
    referencia?.estudio?.id ?? "",
    referencia?.cobertura?.observados ?? "",
    aulas?.frame?.frame_hash ?? "",
    JSON.stringify(aulas?.config?.efectividad ?? null),
  ].join("|");
  useEffect(() => {
    void cargar();
  }, [cargar, llave]);
  const propio = origen && origen.referencia === referencia && origen.aulas === aulas;
  return vigenteTrasHistorico({ referencia, aulas }, propio ? posterior : null);
}
