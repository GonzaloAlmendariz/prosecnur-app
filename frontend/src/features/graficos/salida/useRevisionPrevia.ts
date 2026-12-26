// La revisión previa del informe vivo: junta el validador del plan, los colores sin fijar, lo que el motor avisó en las
// láminas ya dibujadas y lo que dejó la validación de la última exportación. La leen la cabecera ("3 por revisar") y la
// pestaña Salida; el cálculo vive en `modeloRevision.ts`.

import { useMemo } from "react";
import { usePlanStore } from "../store";
import { usePlanValidator } from "../usePlanValidator";
import { useLaminasUi } from "../laminas/laminasStore";
import { useColoresPendientes } from "../estilo/ColoresPendientesAviso";
import { useAvisosPlanSesion } from "../avisosPlan";
import { useDeclaracionAplicada } from "../useDeclaracionAplicada";
import { useAvisosExportacion } from "../avisosExportacion/avisosExportacionStore";
import { useFijarBase } from "../useFijarBase";
import { useBasesEscritas, type BasesEscritas } from "./useBasesEscritas";
import { revisionPrevia, type RevisionPrevia } from "./modeloRevision";

export type ControlRevision = RevisionPrevia & {
  /** Completa los colores que faltan (un paso deshacible); `null` si no falta ninguno. */
  completarColores: (() => void) | null;
  /** Fijar la base de las preguntas que el motor lee de una base sin que el plan lo diga, en todas las láminas. */
  fijarBase: ReturnType<typeof useFijarBase>;
  /** Láminas con una base escrita que no es la de sus gráficos. */
  bases: BasesEscritas;
  /** Láminas ya previsualizadas: los avisos del motor llegan con la vista previa de cada una. */
  vistas: number;
  laminasTotales: number;
};

const RESUMIDOS = new Set(["var-base-implicita"]);

export function useRevisionPrevia(): ControlRevision {
  const slides = usePlanStore((s) => s.plan.slides);
  const { issues } = usePlanValidator();
  const resumenes = useLaminasUi((s) => s.resumenes);
  const colores = useColoresPendientes();
  const plan = useAvisosPlanSesion();
  const { avisos: equivalencias } = useDeclaracionAplicada();
  const previos = useAvisosExportacion((s) => s.previos);
  const fijarBase = useFijarBase();
  const bases = useBasesEscritas();
  const juntarBase = !!fijarBase && fijarBase.laminas > 0;
  const pendientes = colores.pendientes;
  const revision = useMemo(() => revisionPrevia({
    slides,
    issues,
    resumenes,
    colores: pendientes.map((p) => ({ slideId: p.slideId, pregunta: p.pregunta, faltan: p.fila.faltan, lista: p.fila.nombre })),
    previos,
    plan,
    equivalencias,
    resumidos: juntarBase ? RESUMIDOS : undefined,
  }), [slides, issues, resumenes, pendientes, previos, plan, equivalencias, juntarBase]);
  // La cifra cuenta láminas: la que ya está en la lista por otro motivo no suma dos veces.
  const soloPorBase = bases.laminas.filter((b) => !revision.laminas.some((l) => l.id === b.slideId)).length;
  const vistas = slides.filter((s) => resumenes[s.id]).length;
  return {
    ...revision,
    total: revision.total + (juntarBase ? 1 : 0) + soloPorBase,
    bases,
    completarColores: pendientes.length ? colores.completar : null,
    fijarBase: juntarBase ? fijarBase : undefined,
    vistas,
    laminasTotales: slides.length,
  };
}
