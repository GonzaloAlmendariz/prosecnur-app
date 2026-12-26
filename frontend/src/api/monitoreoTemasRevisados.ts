import { apiFetch, handle, headers } from "./core";

/** Los temas que Entregas lista para revisar antes de entregar un corte (`monitoreo_temas_revisados.R`). */
export type ClaveDeTema =
  | "antiguedad"
  | "cambios"
  | "discrepancias"
  | "cortas"
  | "por-resolver"
  | "metas"
  | "observacion"
  | "sin-celda"
  | "titulares";

const RUTA = "/api/monitoreo/corte/temas-revisados";

const claves = (crudo: unknown): string[] => (Array.isArray(crudo) ? crudo.map(String) : typeof crudo === "string" ? [crudo] : []);

/** Los temas ya revisados en el corte vigente; con un corte nuevo la lista vuelve vacía. */
export async function apiTemasRevisados(): Promise<string[]> {
  const raw = await handle<{ ok: true; temas: unknown }>(await apiFetch(RUTA, { headers: headers() }));
  return claves(raw.temas);
}

/** Marca un tema como revisado en este corte, o lo devuelve a la lista. */
export async function apiMarcarTemaRevisado(tema: ClaveDeTema, revisado: boolean): Promise<string[]> {
  const raw = await handle<{ ok: true; temas: unknown }>(await apiFetch(RUTA, {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({ tema, revisado }),
  }));
  return claves(raw.temas);
}
