// monitoreoMapeoColumnas.ts — qué columna lee el telefónico por dato.
//
// Contrato (`api/R/monitoreo_mapeo_columnas.R`):
//   GET  /api/monitoreo/fuentes/columnas
//   POST /api/monitoreo/fuentes/columnas  { source_id, dato, columna }  (columna "" vuelve a buscar por nombre)
// Por fuente: las columnas que trajo la última lectura y, por dato, la que se
// lee (`elegida` si la eligió alguien, si no la que encontró el nombre).

import { apiFetch, handle, headers } from "./core";
import { booleano, lista, registro, texto } from "./normalizarR";

export type DatoDeColumna = {
  dato: string;
  columna: string;
  elegida: boolean;
  encontrada: boolean;
  /** La encuesta en la plataforma solo informa: su llave y su filtro se declaran en otra pestaña. */
  mapeable: boolean;
};

export type ColumnasDeFuente = {
  sourceId: string;
  label: string;
  role: string;
  /** Hay filas de esta fuente en el corte. */
  leida: boolean;
  columnas: string[];
  datos: DatoDeColumna[];
};

export function normalizarColumnasDeFuentes(payload: unknown): ColumnasDeFuente[] {
  return lista(registro(payload).fuentes).map((fuente) => ({
    sourceId: texto(fuente.source_id),
    label: texto(fuente.label),
    role: texto(fuente.role),
    leida: booleano(fuente.leida),
    columnas: (Array.isArray(fuente.columnas) ? fuente.columnas : []).map((columna) => texto(columna)).filter(Boolean),
    datos: lista(fuente.datos).map((dato) => ({
      dato: texto(dato.dato),
      columna: texto(dato.columna),
      elegida: booleano(dato.elegida),
      encontrada: booleano(dato.encontrada),
      mapeable: booleano(dato.mapeable),
    })).filter((dato) => Boolean(dato.dato)),
  })).filter((fuente) => Boolean(fuente.sourceId));
}

export async function getColumnasDeFuentes(): Promise<ColumnasDeFuente[]> {
  return normalizarColumnasDeFuentes(await handle<unknown>(await apiFetch("/api/monitoreo/fuentes/columnas", { headers: headers() })));
}

export async function elegirColumnaDeDato(sourceId: string, dato: string, columna: string): Promise<ColumnasDeFuente[]> {
  return normalizarColumnasDeFuentes(await handle<unknown>(await apiFetch("/api/monitoreo/fuentes/columnas", {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({ source_id: sourceId, dato, columna }),
  })));
}
