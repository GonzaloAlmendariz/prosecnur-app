import type {
  CalcMuestraAulasState,
  CalcMuestraEstudio,
  CalcMuestraWorkspace,
} from "../../../../api/client";
import { historialCorridas } from "../../corridas";
import { safeNumber } from "../../sharedCore";
import { resolveClassroomArtifactStatus } from "../aulas/classroomHandoff";
import {
  classroomSelectionForState,
} from "../shared/frame";
import {
  UNIVERSITY_FACULTY_COMPONENT_ID,
  UNIVERSITY_TOTAL_COMPONENT_ID,
} from "../shared/constants";

export type PaqueteDefensaFingerprint = {
  escenario: "e1" | "e2";
  target: number;
  frameHash: string;
  selectionRunId: string;
};

type PaqueteDefensaContext = {
  estudio: CalcMuestraEstudio;
  workspace: CalcMuestraWorkspace;
  aulasState: CalcMuestraAulasState | null;
  marcoDesactualizado?: boolean;
};

/**
 * Refresca primero los artefactos de aulas y solo después lee el estudio local.
 * Ese orden hace que un cambio E1↔E2 ocurrido durante el await se combine con
 * la respuesta remota anterior y falle cerrado al construir el fingerprint.
 */
export async function leerContextoPaqueteTrasRefresco({
  refrescarAulas,
  leerContextoLocal,
}: {
  refrescarAulas: () => Promise<CalcMuestraAulasState | null>;
  leerContextoLocal: () => Pick<PaqueteDefensaContext, "estudio" | "workspace">;
}): Promise<PaqueteDefensaContext> {
  const aulasState = await refrescarAulas();
  const contextoLocal = leerContextoLocal();
  return { ...contextoLocal, aulasState };
}

function contextoAcreditado({
  estudio,
  workspace,
  aulasState,
  marcoDesactualizado = false,
}: PaqueteDefensaContext) {
  const totalComp = estudio.componentes.find((component) => component.actor_id === UNIVERSITY_TOTAL_COMPONENT_ID);
  const facultyComp = estudio.componentes.find((component) => component.actor_id === UNIVERSITY_FACULTY_COMPONENT_ID);
  if (!totalComp || !facultyComp) return null;
  const status = resolveClassroomArtifactStatus({
    workspace,
    totalComp,
    facultyComp,
    aulasState,
    marcoDesactualizado,
  });
  const selection = classroomSelectionForState(aulasState);
  const frameHash = String(aulasState?.frame?.frame_hash ?? "").trim();
  const selectionRunId = String(selection?.selection_run_id ?? "").trim();
  if (!status.selectedResultReady || !status.selectionReady || !frameHash || !selectionRunId || !selection) return null;
  /**
   * **El paquete de defensa es MÁS estricto que la pantalla, y a propósito.**
   *
   * `classroomHandoff` publica `selectionTargetDiff` sin descalificar: por ADR
   * 0066 la selección manda sobre el conteo, y una superficie puede decir «se
   * sortearon 174 donde la fórmula pedía 165» y seguir funcionando. Eso vale
   * para mirar; no vale para defender.
   *
   * Aquí se serializa un `n_objetivo` junto a una selección concreta, y si los
   * dos no son del mismo escenario el documento afirma algo que no ocurrió —el
   * peor defecto posible en la pieza que existe justamente para sostener el
   * método ante un tercero—. Ante la duda, no se emite: se falla cerrado.
   */
  if (status.selectionTargetDiff) return null;
  return { status, selection, frameHash, selectionRunId };
}

/**
 * **Por qué NO se puede emitir el paquete, en las palabras del caso.**
 *
 * `contextoAcreditado` devuelve `null` por seis motivos distintos y la página
 * los resumía todos en el mismo aviso: «requiere cálculo, marco y selección
 * vigentes para el escenario elegido». Para cinco de ellos eso orienta. Para el
 * sexto —la selección se sorteó para un tamaño y la fórmula pide otro— manda al
 * lector a revisar tres cosas que están perfectamente bien, y no menciona la
 * única que no lo está.
 *
 * Es el caso que ADR 0066 hace NORMAL, no excepcional: la selección manda sobre
 * el conteo, así que un ajuste operativo deliberado deja al paquete sin emitir
 * y sin explicación. El aviso tiene que decir la causa, no sólo el hecho.
 *
 * Sólo se llama cuando el paquete NO se puede emitir: el llamador ya tiene
 * `fingerprint === null` para saberlo, y devolver aquí un `null` que nunca se
 * usa obligaría a cada llamador a redactar su propio texto por defecto. El
 * texto genérico es el DEFECTO de
 * esta función y no del llamador: puesto en el llamador obliga a la página —un
 * archivo congelado a crecimiento— a cargar con la redacción, y deja el caso
 * por defecto lejos de los cinco casos que decide aquí.
 */
export function paqueteDefensaMotivo(context: PaqueteDefensaContext): string {
  const { estudio, workspace, aulasState, marcoDesactualizado = false } = context;
  const totalComp = estudio.componentes.find((c) => c.actor_id === UNIVERSITY_TOTAL_COMPONENT_ID);
  const facultyComp = estudio.componentes.find((c) => c.actor_id === UNIVERSITY_FACULTY_COMPONENT_ID);
  if (!totalComp || !facultyComp) {
    return "El estudio no declara los componentes de universidad y facultad.";
  }
  const status = resolveClassroomArtifactStatus({
    workspace, totalComp, facultyComp, aulasState, marcoDesactualizado,
  });
  const diff = status.selectionTargetDiff;
  if (diff) {
    return `La selección se hizo para ${diff.seleccionadas} cursos-horario y la fórmula pide ${diff.pedidas}. El paquete no se emite con las dos cifras a la vez: repite la selección con el objetivo vigente, o ajusta el objetivo a la selección aleatoria.`;
  }
  return "El paquete requiere cálculo, marco y selección vigentes para el escenario elegido.";
}

export function paqueteDefensaFingerprint(context: PaqueteDefensaContext): PaqueteDefensaFingerprint | null {
  const acreditado = contextoAcreditado(context);
  if (!acreditado) return null;
  return {
    escenario: acreditado.status.aulasScenario,
    target: acreditado.status.currentAulasTarget,
    frameHash: acreditado.frameHash,
    selectionRunId: acreditado.selectionRunId,
  };
}

export function paqueteDefensaFingerprintIgual(
  inicial: PaqueteDefensaFingerprint,
  actual: PaqueteDefensaFingerprint | null,
): boolean {
  return Boolean(
    actual &&
    inicial.escenario === actual.escenario &&
    inicial.target === actual.target &&
    inicial.frameHash === actual.frameHash &&
    inicial.selectionRunId === actual.selectionRunId,
  );
}

export function construirMemoriaPaqueteDefensa(
  context: PaqueteDefensaContext & { timestamp?: string },
) {
  const acreditado = contextoAcreditado(context);
  if (!acreditado) {
    throw new Error("El escenario, el marco o la selección cambiaron; vuelve a generar el paquete.");
  }
  const { estudio, workspace } = context;
  const { status, selection, frameHash } = acreditado;
  const selectedComp = status.selectedComp;
  return {
    schema: "prosecnur_paquete_defensa_v1",
    proyecto: estudio.titulo,
    cliente: estudio.contexto.cliente || null,
    timestamp: context.timestamp ?? new Date().toISOString(),
    escenario: status.aulasScenario,
    actor_id: selectedComp.actor_id,
    semilla: safeNumber(selection.seed, safeNumber(workspace.aulas_config?.semilla)) || null,
    firma_marco: frameHash,
    metodo: String(selection.selector_engine_used ?? selection.selector_engine ?? "") || null,
    parametros_calculo: {
      z: selectedComp.parametros.z,
      p: selectedComp.parametros.p,
      e: selectedComp.parametros.e,
      deff: selectedComp.parametros.deff,
      sobremuestra: selectedComp.parametros.oversample_pct,
    },
    n_objetivo: safeNumber(selectedComp.resultado?.n_objetivo, 0),
    decision_log: estudio.decision_log ?? null,
    historial_corridas: historialCorridas(workspace),
  };
}
