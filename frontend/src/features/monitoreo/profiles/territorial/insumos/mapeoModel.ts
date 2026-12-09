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
  distritos: FilaDeDistrito[];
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
/**
 * Una fila del cruce de distritos. W17 (16 nov 2026): la fila decía el nombre
 * tres veces ("smp San Martin de Porres … San Martín de Porres"). Ahora lo dice
 * una: el del ubigeo si cruzó, si no el de la plataforma. El código de la base
 * va al lado sólo si no es el mismo nombre ni el mismo ubigeo, y la etiqueta de la plataforma sólo
 * si nombra otra cosa ("Cercado" para Lima).
 */
export type FilaDeDistrito = {
  codigo: string;
  etiqueta: string;
  ubigeo: string;
  distrito: string;
  ok: boolean;
  /** El nombre que pinta la fila, una sola vez. */
  nombre: string;
  /** El código de la base, vacío si repite el nombre. */
  clave: string;
  /** La etiqueta de la plataforma, vacía si repite el nombre. */
  alias: string;
};

function comparable(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function filaDeDistrito(fila: { kobo_code?: unknown; kobo_label?: unknown; ubigeo?: unknown; distrito?: unknown }): FilaDeDistrito {
  const codigo = String(fila.kobo_code ?? "").trim();
  const etiqueta = String(fila.kobo_label ?? "").trim();
  const ubigeo = String(fila.ubigeo ?? "").trim();
  const distrito = fila.distrito ? nombreDeDistrito(fila.distrito) : "Sin distrito";
  const ok = Boolean(ubigeo);
  const nombre = ok ? distrito : etiqueta || codigo || "Sin distrito";
  const repite = (texto: string) => !texto || comparable(texto) === comparable(nombre);
  const alias = repite(etiqueta) ? "" : etiqueta;
  // Una base que guarda el ubigeo como código lo pintaba dos veces en la fila.
  const clave = repite(codigo) || comparable(codigo) === comparable(alias) || codigo === ubigeo ? "" : codigo;
  return { codigo, etiqueta, ubigeo, distrito, ok, nombre, clave, alias };
}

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
  /** Roles que no aplican al estudio (N30: UMP en un envío por cuotas): no se listan ni cuentan como pendientes. */
  noAplican: ReadonlySet<string> = new Set(),
): ModeloMapeo {
  const calculada = mapeo ? duracionCalculada(mapeo, state, reports) : null;
  const roles = mapeo
    ? mapeo.variables.filter((variable) => !noAplican.has(variable.campo)).map((variable) => {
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
    // El umbral de entrevista corta lo declara el estudio (se edita encima de esta lista; 5 min sin declarar) y la
    // muy corta es fija en 2 min (checklist-calidad-duracion-2026-11-19).
    { rotulo: "Duración muy corta", valor: `Menos de ${fmt(TERRITORIAL_DURATION_VERY_SHORT_SECONDS / 60)} min` },
    { rotulo: "Duración corta", valor: `${fmt(TERRITORIAL_DURATION_VERY_SHORT_SECONDS / 60)} a ${fmt((n(territorial.min_duration_seconds) ?? TERRITORIAL_DURATION_SHORT_SECONDS) / 60)} min` },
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
    distritos: (territorial?.district_crosswalk ?? []).map(filaDeDistrito),
  };
}
