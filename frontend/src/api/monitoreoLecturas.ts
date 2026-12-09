// monitoreoLecturas.ts — historial de lecturas del campo (los cuatro modos).
//
// Contrato (`api/R/monitoreo_lecturas.R`):
//   GET  /api/monitoreo/lecturas
//   POST /api/monitoreo/lecturas  { modo, corte, cuentan, meta, por_revisar }
// La lista llega la más reciente primero. Una lectura igual a la anterior no se
// anota dos veces (`anotada: false`).

import { apiFetch, handle, headers } from "./core";
import { enteroONulo, lista, registro, texto } from "./normalizarR";

export type LecturaDelCampo = {
  id: string;
  /** Cuándo se leyó, ISO. */
  leidaEn: string;
  modo: string;
  /** El corte que trajo la lectura, como lo muestra la barra. */
  corte: string;
  cuentan: number;
  meta: number | null;
  porRevisar: number | null;
};

export function normalizarLecturas(payload: unknown): LecturaDelCampo[] {
  return lista(registro(payload).lecturas)
    .map((fila) => ({
      id: texto(fila.id),
      leidaEn: texto(fila.leida_en),
      modo: texto(fila.modo),
      corte: texto(fila.corte),
      cuentan: enteroONulo(fila.cuentan),
      meta: enteroONulo(fila.meta),
      porRevisar: enteroONulo(fila.por_revisar),
    }))
    .filter((fila): fila is LecturaDelCampo => Boolean(fila.leidaEn) && fila.cuentan != null);
}

export async function getMonitoreoLecturas(): Promise<LecturaDelCampo[]> {
  return normalizarLecturas(await handle<unknown>(await apiFetch("/api/monitoreo/lecturas", { headers: headers() })));
}

export async function postMonitoreoLectura(input: {
  modo: string;
  corte: string;
  cuentan: number;
  meta: number | null;
  porRevisar: number | null;
}): Promise<LecturaDelCampo[]> {
  return normalizarLecturas(await handle<unknown>(await apiFetch("/api/monitoreo/lecturas", {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({ modo: input.modo, corte: input.corte, cuentan: input.cuentan, meta: input.meta, por_revisar: input.porRevisar }),
  })));
}
