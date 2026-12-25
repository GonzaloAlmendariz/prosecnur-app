import type { MonitoreoState } from "../../../api/monitoreo";
import { avisarConDeshacer } from "../../../components/avisoConDeshacer";

type Decision = { response_id: string; action: "keep_excluded" | "include_with_caveat" | "undo"; candidate_id?: string; note?: string };

/**
 * Aviso con "Deshacer" de una decisión sobre un caso. `antes` es el estado previo a guardarla: sin decisión, deshacer la
 * retira. Si el caso ya estaba incluido con salvedad no se ofrece, porque la persona asignada entonces ya no se conoce.
 */
export function avisarDecisionDeCaso(hecha: Decision, antes: MonitoreoState | null, guardar: (d: Decision) => Promise<boolean>): void {
  const previa = antes?.config?.monitoreo_profile?.reconciliation_decisions?.manual_case_reconciliations?.[hecha.response_id];
  if (previa?.action === "include_with_caveat" || (hecha.action === "undo" && !previa)) return;
  const mensaje = hecha.action === "undo" ? "Decisión del caso retirada" : hecha.action === "include_with_caveat" ? "Caso incluido con salvedad" : "Caso fuera del avance";
  avisarConDeshacer(mensaje, async () => {
    const guardada = await guardar(previa
      ? { response_id: hecha.response_id, action: "keep_excluded", note: previa.note }
      : { response_id: hecha.response_id, action: "undo" });
    if (!guardada) throw new Error("La decisión del caso sigue como estaba.");
  });
}
