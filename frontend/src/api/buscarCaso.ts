import { apiFetch, handle, headers } from "./core";

export type CasoHallado = { codigo: string; respuesta: string; fecha: string; responsable: string };

const texto = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : "");

export function normalizarCasosHallados(raw: unknown): CasoHallado[] {
  const casos = (raw as { casos?: unknown } | null)?.casos;
  return (Array.isArray(casos) ? casos : []).map((c: Record<string, unknown>) => ({
    codigo: texto(c.codigo), respuesta: texto(c.respuesta), fecha: texto(c.fecha), responsable: texto(c.responsable),
  })).filter((c) => c.codigo !== "");
}

/** Respuestas del corte de Monitoreo cuyo código empieza o coincide con `q`. */
export async function apiBuscarCaso(q: string, signal?: AbortSignal): Promise<CasoHallado[]> {
  return normalizarCasosHallados(await handle<unknown>(await apiFetch(`/api/monitoreo/buscar-caso?q=${encodeURIComponent(q)}`, { method: "GET", headers: headers(), signal })));
}
