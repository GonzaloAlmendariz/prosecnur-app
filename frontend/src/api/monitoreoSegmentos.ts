// monitoreoSegmentos.ts — Monitoreo › Acreditación › Avance › Por segmento.
//
// Un corte es un público y una columna de su marco (departamento, familia de
// puestos, unidad, cohorte). El backend ya tiene el estado de cada persona del
// marco (`router_monitoreo_segmentos.R`): aquí solo se leen las tablas, se
// guardan los cortes elegidos y se pide el Excel.
//
// Normalizador defensivo: Plumber serializa con auto_unbox (lista de uno como
// objeto suelto, `NULL` como `{}`, `NA` como `null`). Una cifra ausente queda
// `null`, nunca cero.

import { apiFetch, handle, headers } from "./core";
import { camposDeEntregable, type CamposDeEntregable } from "./jobs";
import { booleano, lista, numeroONulo, texto } from "./normalizarR";

export type SegmentoColumna = { variable: string; categorias: number | null };

export type SegmentoPublico = {
  actor: string;
  marco: number | null;
  completas: number | null;
  parciales: number | null;
  sinRespuesta: number | null;
  pctCompletas: number | null;
  columnas: SegmentoColumna[];
};

export type SegmentoFila = {
  segmento: string;
  marco: number | null;
  completas: number | null;
  parciales: number | null;
  sinRespuesta: number | null;
  /** Completas sobre el marco del segmento, de 0 a 1. */
  pctCompletas: number | null;
  /** Cuántas categorías del marco resume la fila: más de 1 en la fila agrupada. */
  agrupa: number;
  /** Meta de la cuota del mismo público y columna; `null` si el corte no tiene cuota. */
  meta: number | null;
  /** Lo que falta para la meta, sin compensar con otras categorías; `null` sin meta. */
  faltan: number | null;
  /** Completas sobre la meta, de 0 en adelante; `null` sin meta. */
  pctMeta: number | null;
};

export type SegmentoTotal = Omit<SegmentoFila, "segmento" | "agrupa">;

export type SegmentoCorte = {
  id: string;
  actor: string;
  /** La columna del marco. */
  variable: string;
  /** El nombre con que sale en la vista, el PDF y el Excel; sin renombrar, el de la columna. */
  rotulo: string;
  filas: SegmentoFila[];
  total: SegmentoTotal | null;
  /** Categorías reunidas en la fila agrupada (0 si no hubo). */
  agrupadas: number;
  /** De ellas, las que tienen menos de `minCelda` personas. */
  chicas: number;
  /** El corte no se pudo calcular: el público o la columna ya no están en el marco. */
  aviso: string | null;
  /** Hay una cuota con metas para este público y columna: el corte se lee contra la meta. */
  conMeta: boolean;
};

export type SegmentosEstado = {
  preparando: boolean;
  corte: string;
  minCelda: number;
  publicos: SegmentoPublico[];
  cortes: SegmentoCorte[];
  avisos: string[];
};

export type SegmentoEntrada = { id?: string; actor: string; variable: string; rotulo?: string };

function textos(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(texto).filter(Boolean);
  const uno = texto(value);
  return uno ? [uno] : [];
}

function cifras(r: Record<string, unknown>): SegmentoTotal {
  return {
    marco: numeroONulo(r.marco),
    completas: numeroONulo(r.completas),
    parciales: numeroONulo(r.parciales),
    sinRespuesta: numeroONulo(r.sin_respuesta),
    pctCompletas: numeroONulo(r.pct_completas),
    meta: numeroONulo(r.meta),
    faltan: numeroONulo(r.faltan),
    pctMeta: numeroONulo(r.pct_meta),
  };
}

function corte(r: Record<string, unknown>): SegmentoCorte {
  const total = r.total && typeof r.total === "object" && !Array.isArray(r.total) ? cifras(r.total as Record<string, unknown>) : null;
  return {
    id: texto(r.id),
    actor: texto(r.actor),
    variable: texto(r.variable),
    rotulo: texto(r.rotulo) || texto(r.variable),
    filas: lista(r.filas).map((f) => ({ ...cifras(f), segmento: texto(f.segmento) || "Sin dato", agrupa: Math.max(1, numeroONulo(f.agrupa) ?? 1) })),
    total,
    agrupadas: numeroONulo(r.agrupadas) ?? 0,
    chicas: numeroONulo(r.chicas) ?? 0,
    aviso: texto(r.aviso) || null,
    conMeta: (total?.meta ?? 0) > 0,
  };
}

export function normalizarSegmentosEstado(raw: unknown): SegmentosEstado {
  const r = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  return {
    preparando: booleano(r.preparando),
    corte: texto(r.corte),
    minCelda: numeroONulo(r.min_celda) ?? 5,
    publicos: lista(r.publicos)
      .map((p) => ({
        ...cifras(p),
        actor: texto(p.actor),
        columnas: lista(p.columnas)
          .map((c) => ({ variable: texto(c.variable), categorias: numeroONulo(c.categorias) }))
          .filter((c) => c.variable),
      }))
      .filter((p) => p.actor),
    cortes: lista(r.cortes).map(corte).filter((c) => c.id && c.actor && c.variable),
    avisos: textos(r.avisos),
  };
}

export async function apiMonitoreoSegmentos(): Promise<SegmentosEstado> {
  return normalizarSegmentosEstado(await handle<unknown>(await apiFetch("/api/monitoreo/segmentos", { headers: headers() })));
}

export async function apiMonitoreoSegmentosGuardar(cortes: readonly SegmentoEntrada[]): Promise<SegmentosEstado> {
  return normalizarSegmentosEstado(
    await handle<unknown>(
      await apiFetch("/api/monitoreo/segmentos", {
        method: "POST",
        headers: headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({ cortes }),
      }),
    ),
  );
}

export type SegmentosExcel = CamposDeEntregable & { file_id: string; filename: string };

/** Excel del avance por segmento; sin públicos, todos los cortes. */
export async function apiMonitoreoSegmentosExcel(publicos: readonly string[] = []): Promise<SegmentosExcel> {
  const r = await handle<unknown>(
    await apiFetch("/api/monitoreo/segmentos/xlsx", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ publicos }),
    }),
  );
  const o = r && typeof r === "object" && !Array.isArray(r) ? (r as Record<string, unknown>) : {};
  const file_id = texto(o.file_id);
  if (!file_id) throw new Error("El backend no devolvió el Excel del avance por segmento.");
  return { ...camposDeEntregable(o), file_id, filename: texto(o.filename) };
}
