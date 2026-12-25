// Hojas de conteo con cuotas por completar (collection_territorial_papel_pendientes.R): qué unidades siguen abiertas en
// el corte de Monitoreo. Las hojas se piden con `apiMaterialTerritorialPapel(id, "conteo", { alcance: "pendientes" })`.

import { apiFetch, handle, headers } from "./core";
import { booleano, enteroONulo, registro, texto } from "./normalizarR";

export type ConteoPendiente = {
  disponible: boolean;
  /** Por qué no hay cifra: Monitoreo sin corte de esta muestra, o una columna de la base sin relacionar. */
  motivo: "" | "sin_corte" | "sin_variable";
  corte: string;
  total: number;
  /** Las fichas, zonas o sedes sin completar. */
  pendientes: string[];
  /** Entrevistas que faltan en ellas. */
  falta: number;
};

export function normalizarConteoPendiente(r: unknown): ConteoPendiente {
  const o = registro(r);
  const motivo = texto(o.motivo);
  return {
    disponible: booleano(o.disponible),
    motivo: motivo === "sin_corte" || motivo === "sin_variable" ? motivo : "",
    corte: texto(o.corte),
    total: enteroONulo(o.total) ?? 0,
    pendientes: (Array.isArray(o.pendientes) ? o.pendientes : []).map(texto).filter(Boolean),
    falta: enteroONulo(o.falta) ?? 0,
  };
}

export async function apiConteoPendiente(campaignId: string, signal?: AbortSignal): Promise<ConteoPendiente> {
  const q = new URLSearchParams({ id: campaignId });
  return normalizarConteoPendiente(await handle<unknown>(
    await apiFetch(`/api/recopiladores/campaigns/territorial/papel/pendientes?${q}`, { headers: headers(), signal }),
  ));
}
