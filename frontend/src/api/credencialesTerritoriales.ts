// Credenciales del equipo y cartas de presentación de la campaña territorial, en PDF
// (`POST /api/recopiladores/campaigns/territorial/credenciales`, collection_territorial_credenciales.R).
// La vista de cada hoja se pide con la vista impresa (piezas "credenciales" y "carta").

import { apiFetch, handle, headers } from "./core";
import { camposDeEntregable, type CamposDeEntregable } from "./jobs";

export type PiezaDePresentacion = "credenciales" | "carta";

export type PdfDePresentacion = { file_id: string; filename: string; personas: number; paginas: number | null } & CamposDeEntregable;

const entero = (v: unknown): number | null => {
  const x = Array.isArray(v) && v.length === 1 ? v[0] : v;
  return typeof x === "number" && Number.isFinite(x) ? Math.max(0, Math.round(x)) : null;
};
const texto = (v: unknown): string => {
  const x = Array.isArray(v) && v.length === 1 ? v[0] : v;
  return typeof x === "string" ? x : "";
};

export function normalizarPdfDePresentacion(crudo: unknown): PdfDePresentacion {
  const o = crudo && typeof crudo === "object" && !Array.isArray(crudo) ? (crudo as Record<string, unknown>) : {};
  const file_id = texto(o.file_id);
  if (!file_id) throw new Error("El backend no devolvió el PDF.");
  return { ...camposDeEntregable(o), file_id, filename: texto(o.filename), personas: entero(o.personas) ?? 0, paginas: entero(o.paginas) };
}

export async function apiCredencialesTerritoriales(campaignId: string, pieza: PiezaDePresentacion): Promise<PdfDePresentacion> {
  const r = await handle<unknown>(
    await apiFetch("/api/recopiladores/campaigns/territorial/credenciales", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ id: campaignId, pieza }),
    }),
  );
  return normalizarPdfDePresentacion(r);
}
