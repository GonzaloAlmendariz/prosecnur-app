// Monitoreo › Control: el momento de una rellamada corregido a mano. Backend: api/R/monitoreo_rellamadas.R.

import { apiFetch, handle, headers } from "./core";
import { enteroONulo, lista, registro, texto } from "./normalizarR";

export type RellamadaCorregida = {
  codigo: string;
  /** Las dos en `null`: el caso quedó sin momento a propósito. */
  fecha: string | null;
  hora: number | null;
  /** Lo que decía la fila de la hoja al corregir; con otra fila, la corrección ya no vale. */
  fila: string;
};

const RUTA = "/api/monitoreo/rellamadas";

export function normalizarRellamadas(raw: unknown): RellamadaCorregida[] {
  return lista(registro(raw).rellamadas).map(registro).map((r) => ({
    codigo: texto(r.codigo), fecha: texto(r.fecha) || null, hora: enteroONulo(r.hora), fila: texto(r.fila),
  })).filter((r) => r.codigo);
}

export async function apiRellamadas(signal?: AbortSignal): Promise<RellamadaCorregida[]> {
  return normalizarRellamadas(await handle<unknown>(await apiFetch(RUTA, { headers: headers(), signal })));
}

export async function apiGuardarRellamada(r: RellamadaCorregida): Promise<RellamadaCorregida[]> {
  return normalizarRellamadas(await handle<unknown>(await apiFetch(RUTA, {
    method: "POST", headers: headers({ "Content-Type": "application/json" }), body: JSON.stringify(r),
  })));
}

export async function apiQuitarRellamada(codigo: string): Promise<RellamadaCorregida[]> {
  return normalizarRellamadas(await handle<unknown>(await apiFetch(`${RUTA}?codigo=${encodeURIComponent(codigo)}`, {
    method: "DELETE", headers: headers(),
  })));
}
