// aulasFueraDeMuestra.ts — aulas que se agregan a mano a la campaña de aulas, fuera de la
// selección de Cálculo de muestra y de la agenda de Monitoreo
// (api/R/collection_aulas_fuera_muestra.R).

import { apiFetch, handle, headers } from "./core";
import { normalizeCollectionStatePayload, type CollectionStatePayload } from "./recopiladores";

/** Un aula declarada a mano. Sin `codigo`, el motor asigna el siguiente "FM n" libre. */
export type AulaFueraDeMuestra = {
  codigo?: string;
  curso?: string;
  ciclo?: string;
  facultad?: string;
  escuela?: string;
  docente?: string;
  horario?: string;
  aula?: string;
  matriculados?: string;
};

const RUTA = "/api/recopiladores/aulas/fuera-de-muestra";

async function enviar(method: "POST" | "DELETE", body: unknown): Promise<CollectionStatePayload & { agregadas?: number }> {
  const res = await apiFetch(RUTA, {
    method,
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify(body),
  });
  const raw = await handle<unknown>(res);
  const agregadas = raw && typeof raw === "object" && typeof (raw as { agregadas?: unknown }).agregadas === "number"
    ? (raw as { agregadas: number }).agregadas
    : undefined;
  return { ...normalizeCollectionStatePayload(raw), ...(agregadas === undefined ? {} : { agregadas }) };
}

export function apiAgregarAulasFueraDeMuestra(expected_revision: number, aulas: AulaFueraDeMuestra[]) {
  return enviar("POST", { expected_revision, aulas });
}

export function apiQuitarAulaFueraDeMuestra(expected_revision: number, unit_id: string) {
  return enviar("DELETE", { expected_revision, unit_id });
}
