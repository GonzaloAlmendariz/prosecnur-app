// cargaCorteMonitoreo.ts — cada base de Carga frente al corte vigente de Monitoreo.
//
// Contrato: carga_monitoreo_diferencias.R. No se reexporta desde el barrel `client.ts`.

import { apiFetch, handle, headers } from "./core";
import { booleano, enteroONulo, lista, registro, texto } from "./normalizarR";

/** "nueva": cuenta en el corte y no está en la base. "no_cuenta": está en la base y dejó de contar. "retirada": ya no está en el corte. */
export type CambioDeCaso = "nueva" | "no_cuenta" | "retirada";

export type CasoDistinto = { caso: string; cambio: CambioDeCaso; motivo: string };

export type BaseFrenteAlCorte = {
  base: string;
  respuestas: number;
  /** Respuestas del corte que cuentan. */
  corteRespuestas: number;
  coincide: boolean;
  /** Columna con la que se reconocieron los casos; vacía si solo se compararon los totales. */
  identificador: string;
  nuevas: number;
  noCuentan: number;
  retiradas: number;
  /** Los primeros casos distintos; el motor manda 500 como máximo. */
  casos: CasoDistinto[];
  /** La creó Monitoreo: se actualiza con el mismo traslado. */
  deMonitoreo: boolean;
  sourceId: string;
  /** La persona ya decidió conservarla frente a este corte. */
  mantenida: boolean;
};

export type ComparacionConElCorte = {
  /** Fecha y hora del corte (ISO); vacía si no hay. */
  corte: string;
  /** Comparar tarda y todavía no se pidió. */
  pendiente: boolean;
  bases: BaseFrenteAlCorte[];
};

const CAMBIOS: readonly CambioDeCaso[] = ["nueva", "no_cuenta", "retirada"];

export function normalizarComparacion(cruda: unknown): ComparacionConElCorte {
  const r = registro(cruda);
  return {
    corte: texto(r.corte),
    pendiente: booleano(r.pendiente),
    bases: lista(r.bases).map((b) => ({
      base: texto(b.base),
      respuestas: enteroONulo(b.respuestas) ?? 0,
      corteRespuestas: enteroONulo(b.corte_respuestas) ?? 0,
      coincide: booleano(b.coincide),
      identificador: texto(b.identificador),
      nuevas: enteroONulo(b.nuevas) ?? 0,
      noCuentan: enteroONulo(b.no_cuentan) ?? 0,
      retiradas: enteroONulo(b.retiradas) ?? 0,
      casos: lista(b.casos).flatMap((c) => {
        const cambio = CAMBIOS.find((k) => k === texto(c.cambio));
        return cambio ? [{ caso: texto(c.caso), cambio, motivo: texto(c.motivo) }] : [];
      }),
      deMonitoreo: booleano(b.de_monitoreo),
      sourceId: texto(b.source_id),
      mantenida: booleano(b.mantenida),
    })),
  };
}

/** Con `calcular`, compara aunque tarde. */
export async function apiCargaCorteMonitoreo(calcular = false): Promise<ComparacionConElCorte> {
  return normalizarComparacion(await handle<unknown>(
    await apiFetch(`/api/carga/monitoreo-handoff/diferencias${calcular ? "?calcular=1" : ""}`, { headers: headers() }),
  ));
}

export async function apiCargaMantenerBase(base: string): Promise<void> {
  await handle<unknown>(await apiFetch("/api/carga/monitoreo-handoff/mantener", {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({ base }),
  }));
}
