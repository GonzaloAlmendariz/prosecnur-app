// hojasRutaNse.ts: NSE de las manzanas titulares frente a lo que el diseño espera.
// Contrato: `GET /api/hojas-ruta/sample/nse` (hojas_ruta_nse_diseno.R). Las proporciones van de 0 a 1.

import { apiFetch, handle, headers } from "./core";

export type NivelNseMuestra = {
  nivel: string;
  /** 1 Alto a 5 Bajo. */
  codigo: number;
  titulares: number;
  muestra: number;
  esperado: number;
  /** Rango de 95 de cada 100 selecciones con el mismo diseño. */
  desde: number;
  hasta: number;
  fuera: boolean;
};

export type NseDeLaMuestra = {
  titulares: number;
  distritos: number;
  titularesSinDato: number;
  /** Proporción sin NSE de lo que podía salir seleccionado. */
  sinDato: number;
  /** `false` si falta el NSE de más del 5 %: se muestra sin conclusión. */
  concluye: boolean;
  niveles: NivelNseMuestra[];
};

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : Number.NaN);

export function normalizeNseDeLaMuestra(raw: unknown): NseDeLaMuestra | null {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const niveles = (Array.isArray(r.niveles) ? r.niveles : []).flatMap((x): NivelNseMuestra[] => {
    const n = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
    const cifras = [num(n.muestra), num(n.esperado), num(n.desde), num(n.hasta)];
    if (typeof n.nivel !== "string" || cifras.some(Number.isNaN)) return [];
    return [{ nivel: n.nivel, codigo: num(n.codigo), titulares: num(n.titulares) || 0, muestra: cifras[0], esperado: cifras[1], desde: cifras[2], hasta: cifras[3], fuera: n.fuera === true }];
  });
  if (!niveles.length) return null;
  return { titulares: num(r.titulares) || 0, distritos: num(r.distritos) || 0, titularesSinDato: num(r.titulares_sin_dato) || 0, sinDato: num(r.sin_dato) || 0, concluye: r.concluye === true, niveles };
}

export async function getNseDeLaMuestra(init?: Pick<RequestInit, "signal">): Promise<NseDeLaMuestra | null> {
  return normalizeNseDeLaMuestra(await handle<unknown>(await apiFetch("/api/hojas-ruta/sample/nse", { headers: headers(), signal: init?.signal })));
}
