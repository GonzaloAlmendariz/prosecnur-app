import type { MonitoreoState, MonitoreoTerritorialDashboard, MonitoreoTerritorialMapeo } from "../../../../../api/client";
import {
  TERRITORIAL_DURATION_SHORT_SECONDS,
  TERRITORIAL_DURATION_VERY_SHORT_SECONDS,
} from "../../../territorialDuration";
import { fmt, nombreDeDistrito, pctEntero } from "../rotulos";
import { fuenteDeDuracion } from "../control/duracionModel";

/**
 * Insumos › Mapeo y filtro (territorial.md §3.2): las reglas de lectura del
 * formulario. Cada rol con la columna a la que apunta y si existe en la base;
 * el filtro de efectivas con cuántas pasan sobre su base; los umbrales que
 * alimentan la Bandeja; y el cruce de distritos de Kobo a ubigeo.
 */

export type EstadoDeRol = "encontrada" | "calculada" | "sin-mapear" | "ausente";

export type FilaDeRol = {
  campo: string;
  rol: string;
  /** Columna a la que apunta el rol; con la duración calculada, las de inicio y fin unidas con "y". */
  columna: string;
  /** Las columnas una por una, para pintarlas por separado. */
  columnas: string[];
  estado: EstadoDeRol;
  rotuloDeEstado: string;
};

export type ModeloMapeo = {
  roles: FilaDeRol[] | null;
  pendientes: number;
  filtro: { pregunta: string; valores: string[]; pasan: number | null; noPasan: number | null; base: number | null; proporcion: string } | null;
  umbrales: Array<{ rotulo: string; valor: string; ayuda?: string }>;
  distritos: Array<{ codigo: string; etiqueta: string; ubigeo: string; distrito: string; ok: boolean }>;
};

const ROTULO_DE_ESTADO: Record<EstadoDeRol, string> = {
  encontrada: "En la base",
  calculada: "Calculada de inicio y fin",
  "sin-mapear": "Sin columna",
  ausente: "Columna ausente",
};

function n(valor: unknown): number | null {
  const numero = Number(valor);
  return valor != null && valor !== "" && Number.isFinite(numero) ? numero : null;
}

function segundosEnTexto(valor: number | null): string {
  if (valor == null) return "—";
  return valor >= 120 && valor % 60 === 0 ? `${fmt(valor / 60)} min` : `${fmt(valor)} s`;
}

/**
 * W12 (16/11): sin columna de duración, el motor la calcula de inicio y fin
 * (`.monitoreo_territorial_duration_source`: `duration_var` si existe; si no,
 * `start_var` y `end_var` cuando las dos están en la base). El rol decía "Sin
 * columna" mientras Señales contaba 1,283 casos con duración. Manda lo que el
 * motor declara en el corte (`duration_source_type`); sin corte, la misma regla
 * sobre la config y las columnas de la base. Devuelve las dos columnas o `null`.
 */
export function duracionCalculada(
  mapeo: MonitoreoTerritorialMapeo | null | undefined,
  state: MonitoreoState | null | undefined,
  reports: MonitoreoTerritorialDashboard | null | undefined,
): string[] | null {
  const fuente = fuenteDeDuracion(Array.isArray(reports?.response_audit) ? reports.response_audit : []);
  if (fuente.tipo === "inicio-fin") return fuente.columnas.length === 2 ? fuente.columnas : null;
  if (fuente.tipo !== "desconocida") return null;
  const territorial = state?.config?.territorial;
  const inicio = String(territorial?.start_var ?? "").trim();
  const fin = String(territorial?.end_var ?? "").trim();
  const columnas = new Set((mapeo?.columnas ?? []).map((columna) => columna.nombre));
  return inicio && fin && columnas.has(inicio) && columnas.has(fin) ? [inicio, fin] : null;
}

export function construirMapeo(
  mapeo: MonitoreoTerritorialMapeo | null | undefined,
  state: MonitoreoState | null | undefined,
  reports: MonitoreoTerritorialDashboard | null | undefined,
): ModeloMapeo {
  const calculada = mapeo ? duracionCalculada(mapeo, state, reports) : null;
  const roles = mapeo
    ? mapeo.variables.map((variable) => {
      if (variable.campo === "duration_var" && !variable.resuelta && calculada) {
        return { campo: variable.campo, rol: variable.etiqueta, columna: calculada.join(" y "), columnas: calculada, estado: "calculada" as const, rotuloDeEstado: ROTULO_DE_ESTADO.calculada };
      }
      const estado: EstadoDeRol = variable.resuelta ? "encontrada" : variable.motivo === "columna_ausente" ? "ausente" : "sin-mapear";
      const columnas = variable.apunta_a ? [variable.apunta_a] : [];
      return { campo: variable.campo, rol: variable.etiqueta, columna: variable.apunta_a, columnas, estado, rotuloDeEstado: ROTULO_DE_ESTADO[estado] };
    })
    : null;

  const validez = reports?.source_validity;
  const pasan = n(validez?.effective_count);
  const noPasan = n(validez?.non_effective_count);
  const base = n(validez?.total_responses);
  const etiquetas = new Map((validez?.options ?? []).map((opcion) => [String(opcion.value), String(opcion.label || opcion.value)]));

  const territorial = state?.config?.territorial;
  const umbrales = territorial ? [
    { rotulo: "GPS cerca de su manzana hasta", valor: `${fmt(territorial.geo_thresholds_m?.cerca)} m` },
    { rotulo: "GPS en revisión hasta", valor: `${fmt(territorial.geo_thresholds_m?.revision)} m` },
    // Los cortes de la Bandeja y de Señales son los del motor (2 y 5 min). `min_duration_seconds` de la config
    // territorial no lo lee ningún cálculo del modo: mostrarlo como umbral contradecía a Señales (W12).
    { rotulo: "Duración muy corta", valor: `Menos de ${fmt(TERRITORIAL_DURATION_VERY_SHORT_SECONDS / 60)} min` },
    { rotulo: "Duración corta", valor: `${fmt(TERRITORIAL_DURATION_VERY_SHORT_SECONDS / 60)} a ${fmt(TERRITORIAL_DURATION_SHORT_SECONDS / 60)} min` },
    // Regla de Gonzalo: el control de tiempo revisa las cortas; el umbral de las
    // largas es un dato, no una alerta.
    { rotulo: "Duración larga desde", valor: segundosEnTexto(n(territorial.max_duration_seconds)), ayuda: "Es un dato, no una alerta: la Bandeja sólo revisa las cortas" },
    { rotulo: "Edad a revisar desde", valor: `${fmt(territorial.high_age_review)} años` },
  ] : [];

  return {
    roles,
    pendientes: roles ? roles.filter((rol) => rol.estado !== "encontrada" && rol.estado !== "calculada").length : 0,
    filtro: validez ? {
      pregunta: String(validez.field_label || validez.field_resolved || validez.field || ""),
      valores: (validez.values ?? []).map((valor) => etiquetas.get(String(valor)) ?? String(valor)),
      pasan,
      noPasan,
      base,
      proporcion: pasan != null && base ? pctEntero(pasan, base) : "—",
    } : null,
    umbrales,
    distritos: (territorial?.district_crosswalk ?? []).map((fila) => ({
      codigo: String(fila.kobo_code ?? ""),
      etiqueta: String(fila.kobo_label ?? ""),
      ubigeo: String(fila.ubigeo ?? ""),
      distrito: fila.distrito ? nombreDeDistrito(fila.distrito) : "Sin distrito",
      ok: Boolean(String(fila.ubigeo ?? "").trim()),
    })),
  };
}
