// materialTelefonicaCierre.ts: el cierre de cada caso de la campaña telefónica (Material › Cierre).
//
//   POST /api/recopiladores/campaigns/telefonica/cierre  {id}   el Excel con llave, status y fecha, y sus conteos
//
// Errores: E_COLLECTION_TELEFONICA_CIERRE_SIN_BARRIDO, _SIN_CASOS y _CAMBIO (409), _COLUMNA y _LLAVE_REPETIDA (422).

import { apiFetch, handle, headers } from "./core";
import { camposDeEntregable, type CamposDeEntregable } from "./jobs";

export type CierreTelefonico = {
  file_id: string;
  filename: string;
  casos: number;
  sin_llamar: number;
  /** Con intentos o fecha y sin status: salen con el status vacío. */
  sin_status: number;
  /** Filas con datos y sin llave: no salen. */
  sin_llave: number;
  fechas_ilegibles: number;
} & CamposDeEntregable;

/** R serializa un vector de largo uno como escalar o como lista de uno. */
const escalar = (v: unknown): unknown => (Array.isArray(v) && v.length === 1 ? v[0] : v);
const entero = (v: unknown): number => {
  const n = Number(escalar(v));
  return Number.isFinite(n) && n > 0 ? Math.trunc(n) : 0;
};
const texto = (v: unknown): string => {
  const x = escalar(v);
  return typeof x === "string" ? x : "";
};

export function normalizarCierreTelefonico(r: unknown): CierreTelefonico {
  const o = r && typeof r === "object" && !Array.isArray(r) ? (r as Record<string, unknown>) : {};
  const file_id = texto(o.file_id);
  if (!file_id) throw new Error("El backend no devolvió el cierre.");
  return {
    ...camposDeEntregable(o), file_id, filename: texto(o.filename), casos: entero(o.casos), sin_llamar: entero(o.sin_llamar),
    sin_status: entero(o.sin_status), sin_llave: entero(o.sin_llave), fechas_ilegibles: entero(o.fechas_ilegibles),
  };
}

export async function apiMaterialTelefonicaCierre(campaignId: string): Promise<CierreTelefonico> {
  return normalizarCierreTelefonico(
    await handle<unknown>(
      await apiFetch("/api/recopiladores/campaigns/telefonica/cierre", {
        method: "POST",
        headers: headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({ id: campaignId }),
      }),
    ),
  );
}
