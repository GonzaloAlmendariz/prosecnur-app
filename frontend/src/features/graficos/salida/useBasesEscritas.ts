import { useEffect, useMemo } from "react";
import { create } from "zustand";
import { revisarBasesEscritas, type BaseEscritaRevisada } from "../../../api/graficosBasesEscritas";
import { usePlanStore } from "../store";
import { basesVigentes, conBaseConfirmada, conBasesCorregidas, laminasConBaseEscrita } from "./basesEscritas";

/** Lo último que comparó el motor. La cabecera y Salida leen lo mismo: un pedido por versión del plan, no uno por vista. */
type Revisadas = { firma: string; laminas: BaseEscritaRevisada[] };
const useRevisadas = create<Revisadas>(() => ({ firma: "", laminas: [] }));

/** Espera a que la persona termine de escribir antes de contar casos en el motor. */
const ESPERA_MS = 900;

export type BasesEscritas = {
  laminas: BaseEscritaRevisada[];
  /** Cuántas tienen una corrección única. */
  corregibles: number;
  corregir: (cuales: readonly BaseEscritaRevisada[]) => void;
  conservar: (cual: BaseEscritaRevisada) => void;
};

export function useBasesEscritas(): BasesEscritas {
  const slides = usePlanStore((s) => s.plan.slides);
  const transformar = usePlanStore((s) => s.transformarLaminas);
  const revisadas = useRevisadas((s) => s.laminas);
  const conBase = useMemo(() => laminasConBaseEscrita(slides), [slides]);
  const firma = useMemo(() => (conBase.length ? JSON.stringify(conBase) : ""), [conBase]);

  useEffect(() => {
    if (useRevisadas.getState().firma === firma) return undefined;
    if (!firma) {
      useRevisadas.setState({ firma: "", laminas: [] });
      return undefined;
    }
    const control = new AbortController();
    const espera = window.setTimeout(() => {
      if (useRevisadas.getState().firma === firma) return;
      revisarBasesEscritas(conBase, { signal: control.signal })
        .then((laminas) => useRevisadas.setState({ firma, laminas }))
        .catch(() => undefined);   // sin datos cargados no hay con qué comparar: la revisión sigue con lo demás
    }, ESPERA_MS);
    return () => { window.clearTimeout(espera); control.abort(); };
  }, [firma, conBase]);

  return useMemo(() => {
    const laminas = basesVigentes(slides, revisadas);
    return {
      laminas,
      corregibles: laminas.filter((l) => l.propuesta !== null).length,
      corregir: (cuales) => transformar((actuales) => conBasesCorregidas(actuales, cuales)),
      conservar: (cual) => transformar((actuales) => conBaseConfirmada(actuales, cual)),
    };
  }, [slides, revisadas, transformar]);
}
