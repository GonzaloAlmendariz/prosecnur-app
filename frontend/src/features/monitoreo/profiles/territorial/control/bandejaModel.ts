import { formatoDecimal } from "../../../../../lib/formatoNumero";
import {
  normalizeTerritorialConsultasDeManzana,
  type MonitoreoTerritorialDashboard,
  type TerritorialConsultaDeManzanaEnBandeja,
  type TerritorialInternalReviewCase,
} from "../../../../../api/client";
import { territorialDurationOperationalStatusFromValues } from "../../../territorialDuration";
import { rotuloDeMotivo as rotuloDeMotivoDeObservacion } from "../avance/resumenModel";
import { diaYMes, fmt, nombreDeDistrito, numeroDeUmp, rotuloDeAplicador } from "../rotulos";
import { metrosALaManzanaPropia } from "../../../../../api/monitoreoDistanciaPropia";
import { envioEnLima } from "./horaDeEnvio";
import { textoDeMinutos } from "../lienzo/carrilesDeHorario";

/**
 * Control › Bandeja (territorial.md §3.6): los casos en observación
 * (`internal_queries$review_cases`, corte de Consultas) con filtros por motivo
 * principal y por distrito, las UMP iniciadas incompletas aparte
 * (`internal_queries$incomplete_blocks`) y las respuestas anuladas por alcance.
 *
 * Una cifra, una base (D5 del checklist de zonas, 2026-11-15): "Casos en
 * observación" es la misma máscara que `advance$observacion` y la misma cifra
 * que la insignia de Control (`casosEnObservacion`). La bandeja cuenta cada
 * caso una vez, por su motivo principal; Avance › Resumen cuenta por motivo y
 * un caso entra en todos los suyos.
 *
 * Regla de Gonzalo para el control de tiempo: se revisan las encuestas CORTAS
 * (menos del umbral del estudio, 5 min sin declarar, y las de menos de 2 aparte). Una larga no es un problema:
 * si llegara un caso de duración que no es corto, no entra a la bandeja ni a
 * sus conteos.
 */

export type MotivoDeBandeja = "gps-lejos" | "gps-revision" | "sin-gps" | "gps-sin-cruce" | "muy-corta" | "corta" | "ump" | "registro";

export const ROTULO_DE_MOTIVO: Record<MotivoDeBandeja, string> = {
  "gps-lejos": "GPS a más de 300 m",
  "gps-revision": "GPS entre 150 y 300 m",
  "sin-gps": "Sin GPS",
  "gps-sin-cruce": "GPS sin cruce con la ruta",
  "muy-corta": "Duración menor a 2 min",
  // El umbral lo declara el estudio (5 min sin declarar): el rótulo no fija la cifra. La muy corta sí es fija.
  corta: "Duración corta",
  ump: "UMP iniciada incompleta",
  registro: "Registro por revisar",
};

const ORDEN: MotivoDeBandeja[] = ["gps-lejos", "gps-revision", "sin-gps", "gps-sin-cruce", "muy-corta", "corta", "ump", "registro"];

/** El motivo principal que publica el motor (`.monitoreo_territorial_observation_reasons`). */
const MOTIVO_DEL_MOTOR: Record<string, MotivoDeBandeja> = {
  gps_lejos: "gps-lejos",
  gps_revision: "gps-revision",
  gps_sin_gps: "sin-gps",
  gps_sin_cruce: "gps-sin-cruce",
  duracion_muy_corta: "muy-corta",
  duracion_corta: "corta",
};

export type CasoDeBandeja = {
  id: string;
  responseId: string;
  /** Lo que se lee en la columna Caso: el formulario, o la UMP si el caso es de una UMP entera. */
  etiqueta: string;
  motivo: MotivoDeBandeja;
  rotuloDeMotivo: string;
  /** Todos los motivos de observación del caso, el principal primero. */
  senales: string[];
  detalle: string;
  dia: string;
  fechaIso: string;
  hora: string;
  distrito: string;
  /** La UMP que el encuestador escribió en el formulario ("R66" en un reemplazo): rótulo, no clave. */
  ump: string;
  /**
   * El código de la manzana del caso (`block_id` del motor): la manzana de la hoja de ruta a la que el motor lo
   * asignó o, sin cruce, la más cercana. Es el identificador con el que la ficha busca la UMP del caso.
   */
  idManzana: string;
  /** UMP de la manzana de la hoja de ruta según el motor (`advance_block_ump`): la clave con que pide sus casos. */
  umpDeLaManzana: string;
  /** Lo que escribió el encuestador y si coordinación lo corrigió en Conciliación (`ump_escrita`, `ump_corregida`). */
  umpEscrita?: string;
  umpCorregida?: boolean;
  manzana: string;
  aplicador: string;
  /** El motivo no es "Sin GPS". */
  conGps: boolean;
  /** Metros a la manzana de su UMP; `null` sin GPS o si el corte no la trae (nunca la más cercana). */
  distanciaM: number | null;
  distancia: string;
  duracion: string;
};

export type AnuladoDeBandeja = { id: string; responseId: string; rotulo: string; motivo: string; dia: string };

/** Una anulación de la producción entera de un aplicador. */
export type ProduccionAnulada = { id: string; aplicador: string; casos: number | null; motivo: string; dia: string };

export type UmpIncompleta = { id: string; ump: string; distrito: string; aplicador: string; validas: number; meta: number | null };

export type AnulacionesDeBandeja = {
  /** Respuestas anuladas, de todos los alcances (`summary$annulled_responses`). */
  respuestas: number;
  /** Respuestas anuladas por anular la producción entera de un aplicador. */
  casosPorProduccion: number;
  /** Respuestas anuladas una a una. */
  casosUnoAUno: number;
  produccion: ProduccionAnulada[];
  casos: AnuladoDeBandeja[];
};

export type ModeloBandeja = {
  disponible: boolean;
  /** Casos en observación del corte: la cifra de Avance y de la insignia de Control. */
  casosEnObservacion: number;
  casos: CasoDeBandeja[];
  filtros: Array<{ clave: MotivoDeBandeja; rotulo: string; casos: number }>;
  distritos: Array<{ distrito: string; casos: number }>;
  umpsIncompletas: UmpIncompleta[];
  anulaciones: AnulacionesDeBandeja;
  /** Los anulados uno a uno (compatibilidad con la lectura anterior). */
  anulados: AnuladoDeBandeja[];
  /** El corte trae `own_block_distance_m` en los casos; sin ella la columna dice "Sin medir". */
  distanciaPropia: boolean;
  /** ADR 0149 §4: UMP con casos en la titular y en su reemplazo, a la espera de coordinación. */
  consultasDeManzana: Array<TerritorialConsultaDeManzanaEnBandeja & { distritoRotulo: string; umpRotulo: string }>;
};

function entero(valor: unknown): number | null {
  const numero = Number(valor);
  return valor != null && valor !== "" && Number.isFinite(numero) ? Math.max(0, Math.round(numero)) : null;
}

/**
 * Casos en observación del corte, con una sola regla para la bandeja y la
 * insignia de Control: `review_cases_total` del motor (sin el corte a 5000).
 * Si el motor todavía no lo publica, las respuestas distintas de la bandeja
 * sin las UMP iniciadas incompletas, que no son casos.
 */
export function casosEnObservacion(consultas: MonitoreoTerritorialDashboard | null | undefined): number | null {
  const internas = consultas?.internal_queries;
  const crudos = internas?.review_cases;
  if (!Array.isArray(crudos)) return null;
  const total = entero(internas?.review_cases_total);
  if (total != null) return total;
  return casosUnicos(crudos).length;
}

/**
 * Una fila por respuesta, la de motivo más grave; sin las UMP enteras. Es la
 * regla de "Casos en observación": la usan la bandeja, la insignia y Equipo.
 */
export function casosUnicos(crudos: readonly TerritorialInternalReviewCase[]): TerritorialInternalReviewCase[] {
  const conMotivo = crudos
    .map((caso) => ({ caso, motivo: motivoDe(caso) }))
    .filter((item): item is { caso: TerritorialInternalReviewCase; motivo: MotivoDeBandeja } => item.motivo != null && item.motivo !== "ump");
  conMotivo.sort((a, b) => ORDEN.indexOf(a.motivo) - ORDEN.indexOf(b.motivo));
  const vistos = new Set<string>();
  const unicos: TerritorialInternalReviewCase[] = [];
  for (const { caso } of conMotivo) {
    const clave = String(caso.response_id ?? "").trim() || String(caso.id);
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    unicos.push(caso);
  }
  return unicos;
}

/** Los motivos del caso (`motivos` del motor; con auto_unbox uno llega como texto), sin repetir. */
function senalesDe(caso: TerritorialInternalReviewCase, principal: string): string[] {
  const crudos = Array.isArray(caso.motivos) ? caso.motivos : caso.motivos ? [caso.motivos] : [];
  const rotulos = crudos.map((clave) => String(clave).trim()).filter(Boolean).map((clave) => MOTIVO_DEL_MOTOR[clave] ? ROTULO_DE_MOTIVO[MOTIVO_DEL_MOTOR[clave]] : rotuloDeMotivoDeObservacion(clave));
  return [...new Set([principal, ...rotulos])];
}

export function motivoDe(caso: TerritorialInternalReviewCase): MotivoDeBandeja | null {
  const delMotor = String(caso.motivo ?? "").trim();
  if (delMotor) return MOTIVO_DEL_MOTOR[delMotor] ?? "registro";
  if (caso.type === "gps") {
    if (caso.geo_estado === "geo_no_defendible") return "gps-lejos";
    if (caso.geo_estado === "geo_revision") return "gps-revision";
    return "sin-gps";
  }
  if (caso.type === "duration") {
    const segundos = Number(caso.duration_seconds);
    const estado = territorialDurationOperationalStatusFromValues({
      seconds: Number.isFinite(segundos) && segundos > 0 ? segundos : null,
      durationStatus: caso.duration_status,
      durationOperationalStatus: caso.duration_operational_status,
      durationOperationalLabel: caso.duration_operational_label,
    });
    if (estado === "muy_corto") return "muy-corta";
    return estado === "corto" ? "corta" : null;
  }
  if (caso.type === "ump") return "ump";
  return "registro";
}

/**
 * "12:05 min" de segundos, o "—". Por debajo de una hora van los segundos: en los casos de duración corta importan.
 * Desde una hora, horas y minutos como en GPS de la jornada (`textoDeDuracion`): "1 h 15 min", "45 h 59 min" (un
 * formulario abierto de un día para otro salía "2759:15"); la hora exacta, "2 h". Espacios no separables, para que no se parta en la columna.
 */
export function minutosYSegundos(segundos: unknown): string {
  const valor = Number(segundos);
  if (segundos == null || !Number.isFinite(valor) || valor <= 0) return "—";
  const total = Math.round(valor);
  if (total >= 3600) {
    const minutos = Math.round(total / 60);
    // Hora exacta: "2 h", sin el "0 min".
    const texto = minutos % 60 === 0 ? `${minutos / 60} h` : textoDeMinutos(minutos);
    return texto.replace(/ /g, "\u00a0");
  }
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}\u00a0min`;
}

/** ¿El corte trae la distancia a la manzana de su UMP en los casos? */
export function traeDistanciaPropia(casos: readonly object[]): boolean {
  return casos.some((caso) => "own_block_distance_m" in caso);
}

export function textoDeMetros(metros: number | null): string {
  if (metros == null) return "Sin GPS";
  return metros >= 1000 ? `${formatoDecimal(metros / 1000, 1)} km` : `${fmt(Math.round(metros))} m`;
}

/** Lo que dice la columna, y el inspector, cuando el caso tiene GPS pero el corte no trae su distancia propia. */
export const SIN_MEDIR = "Sin medir";
export const CAUSA_SIN_MEDIR = "El corte no trae la distancia a la manzana de su UMP";

/**
 * La distancia de un caso de la Bandeja, la misma en la lista, en el inspector y en su mapa: SOLO la distancia a la
 * manzana de su UMP (`own_block_distance_m`). Los motivos de GPS se miden contra esa manzana, así que la cifra de la
 * manzana más cercana de la muestra (`distance_m`, que puede ser de otra UMP) contradecía al motivo en la misma fila.
 * Sin la propia, "Sin medir"; sin GPS, "Sin GPS".
 */
export function textoDeDistanciaDelCaso(metros: number | null, conGps: boolean): string {
  if (!conGps) return "Sin GPS";
  return metros == null ? SIN_MEDIR : textoDeMetros(metros);
}

/**
 * N6 (séptima ronda, 16/11): el código y el nombre del encuestador de una fila ("P824" y "Revilla Ciriaco Marco"),
 * para que la columna muestre solo el código cuando el nombre no cabe entero. Sin código reconocible, todo es nombre
 * y nada se oculta.
 */
export function partesDelAplicador(aplicador: string): { codigo: string; nombre: string } {
  const completo = aplicador.trim();
  const coma = completo.indexOf(",");
  const codigo = coma > 0 ? completo.slice(0, coma).trim() : "";
  if (!/^[A-Za-z]{0,3}\d+[A-Za-z]?$/.test(codigo)) return { codigo: "", nombre: completo };
  return { codigo, nombre: completo.slice(coma + 1).trim() };
}

export function construirBandeja(consultas: MonitoreoTerritorialDashboard | null | undefined): ModeloBandeja {
  const crudos = consultas?.internal_queries?.review_cases;
  const casos: CasoDeBandeja[] = casosUnicos(crudos ?? []).flatMap((caso) => {
    const motivo = motivoDe(caso);
    if (!motivo) return [];
    const conGps = motivo !== "sin-gps" && caso.geo_estado !== "geo_sin_gps";
    const propia = conGps ? metrosALaManzanaPropia(caso) : null;
    const envio = envioEnLima(caso);
    const responseId = String(caso.response_id ?? "");
    const ump = numeroDeUmp(caso.ump);
    return [{
      id: String(caso.id),
      responseId,
      // Un caso de UMP («UMP iniciada incompleta») no trae formulario: su id es
      // la clave del motor («ump:ump_iniciada_incompleta:1501…») y no se pinta.
      etiqueta: responseId ? responseId.slice(0, 8) : ump ? `UMP ${ump}` : "Sin formulario",
      motivo,
      rotuloDeMotivo: ROTULO_DE_MOTIVO[motivo],
      senales: senalesDe(caso, ROTULO_DE_MOTIVO[motivo]),
      detalle: String(caso.reason ?? ""),
      dia: diaYMes(envio.fechaIso || caso.submission_date),
      fechaIso: envio.fechaIso,
      hora: envio.hora,
      distrito: nombreDeDistrito(caso.district),
      ump,
      idManzana: String(caso.block_id ?? "").trim(),
      umpDeLaManzana: numeroDeUmp(caso.advance_block_ump),
      umpEscrita: String(caso.ump_escrita ?? "").trim(),
      umpCorregida: caso.ump_corregida === true,
      manzana: String(caso.manzana ?? ""),
      aplicador: rotuloDeAplicador(caso.responsible || caso.pulso_code),
      conGps,
      distanciaM: propia,
      distancia: textoDeDistanciaDelCaso(propia, conGps),
      duracion: minutosYSegundos(caso.duration_seconds),
    }];
  });
  casos.sort((a, b) => ORDEN.indexOf(a.motivo) - ORDEN.indexOf(b.motivo) || a.fechaIso.localeCompare(b.fechaIso) || a.hora.localeCompare(b.hora));

  const porDistrito = new Map<string, number>();
  for (const caso of casos) porDistrito.set(caso.distrito, (porDistrito.get(caso.distrito) ?? 0) + 1);

  const anulaciones = construirAnulaciones(consultas);

  return {
    disponible: Array.isArray(crudos),
    distanciaPropia: traeDistanciaPropia(crudos ?? []),
    casosEnObservacion: casosEnObservacion(consultas) ?? casos.length,
    casos,
    filtros: ORDEN.map((clave) => ({ clave, rotulo: ROTULO_DE_MOTIVO[clave], casos: casos.filter((caso) => caso.motivo === clave).length }))
      .filter((filtro) => filtro.casos > 0),
    distritos: [...porDistrito.entries()].map(([distrito, cantidad]) => ({ distrito, casos: cantidad }))
      .sort((a, b) => a.distrito.localeCompare(b.distrito, "es")),
    umpsIncompletas: construirUmpsIncompletas(consultas),
    anulaciones,
    anulados: anulaciones.casos,
    consultasDeManzana: normalizeTerritorialConsultasDeManzana(consultas?.internal_queries?.ump_consultas_manzana)
      .map((item) => ({ ...item, distritoRotulo: nombreDeDistrito(item.distrito), umpRotulo: numeroDeUmp(item.ump) })),
  };
}

/**
 * Las UMP iniciadas incompletas: `incomplete_blocks` del motor. Un motor
 * anterior las mezclaba con los casos (`type = "ump"` en `review_cases`).
 */
function construirUmpsIncompletas(consultas: MonitoreoTerritorialDashboard | null | undefined): UmpIncompleta[] {
  const internas = consultas?.internal_queries;
  const bloques = (internas?.incomplete_blocks ?? []) as Array<Partial<TerritorialInternalReviewCase> & Record<string, unknown>>;
  const deBloques = bloques.filter((bloque) => bloque.type === "ump");
  const antiguos = (internas?.review_cases ?? []).filter((caso) => caso.type === "ump") as Array<Partial<TerritorialInternalReviewCase> & Record<string, unknown>>;
  return [...deBloques, ...antiguos].map((bloque, indice) => ({
    id: String(bloque.id ?? bloque.id_manzana ?? `ump-${indice}`),
    ump: numeroDeUmp(bloque.ump),
    distrito: nombreDeDistrito(bloque.distrito ?? bloque.district),
    aplicador: rotuloDeAplicador(String(bloque.responsable ?? bloque.responsible ?? "")),
    validas: entero(bloque.validas) ?? 0,
    meta: entero(bloque.meta),
  })).sort((a, b) => a.distrito.localeCompare(b.distrito, "es") || a.ump.localeCompare(b.ump, "es", { numeric: true }));
}

/**
 * Las respuestas anuladas por alcance. "Anulados" es el total de respuestas
 * anuladas (`summary$annulled_responses`), no solo las anuladas una a una: la
 * anulación de la producción entera de un aplicador anula todas sus
 * respuestas. El desglose viene de `summary$annulled_by_scope`; sin él, las
 * anuladas una a una son las entradas activas de alcance "response" y el resto
 * va a la producción entera.
 */
function construirAnulaciones(consultas: MonitoreoTerritorialDashboard | null | undefined): AnulacionesDeBandeja {
  const pago = consultas?.production_annulments;
  const activas = (pago?.entries ?? []).filter((entrada) => entrada.status === "active");
  const casos = activas
    .filter((entrada) => entrada.scope === "response")
    .map((entrada) => ({
      id: entrada.id,
      responseId: String(entrada.response_id ?? ""),
      rotulo: String(entrada.response_label || entrada.response_id || ""),
      motivo: String(entrada.reason ?? ""),
      dia: diaYMes(entrada.created_at),
    }));
  const porAplicador = new Map((pago?.responsibles ?? []).map((item) => [item.key, item]));
  const produccion = activas
    .filter((entrada) => entrada.scope !== "response")
    .map((entrada) => {
      const clave = String(entrada.responsible_key ?? "");
      return {
        id: entrada.id,
        aplicador: rotuloDeAplicador(String(entrada.responsible_label || porAplicador.get(clave)?.label || clave)),
        casos: entero(porAplicador.get(clave)?.responses ?? entrada.impact?.responses_excluded),
        motivo: String(entrada.reason ?? ""),
        dia: diaYMes(entrada.created_at),
      };
    });
  const alcance = pago?.summary?.annulled_by_scope;
  const unoAUno = entero(alcance?.response);
  const total = entero(pago?.summary?.annulled_responses);
  const porProduccion = entero(alcance?.all_production);
  const casosUnoAUno = unoAUno ?? casos.length;
  const respuestas = total ?? (porProduccion ?? 0) + casosUnoAUno;
  return {
    respuestas,
    casosPorProduccion: porProduccion ?? Math.max(0, respuestas - casosUnoAUno),
    casosUnoAUno,
    produccion,
    casos,
  };
}

export function esMotivoDeBandeja(valor: unknown): valor is MotivoDeBandeja {
  return typeof valor === "string" && (ORDEN as string[]).includes(valor);
}

export function filtrarBandeja(casos: readonly CasoDeBandeja[], motivo: MotivoDeBandeja | null, distrito: string | null): CasoDeBandeja[] {
  return casos.filter((caso) => (!motivo || caso.motivo === motivo) && (!distrito || caso.distrito === distrito));
}

// ---------- El caso en la dirección (`foco`) ----------

/**
 * Lo que dice `foco` en la Bandeja: el motivo del filtro (`gps-lejos`), el caso de la ficha (`55d44a44`, los ocho
 * primeros caracteres del formulario) o los dos (`gps-lejos:55d44a44`). Un foco de otra vista (`P316:2026-06-23`,
 * `decidir:<ump_id>`) no nombra ningún caso y deja la ficha cerrada.
 */
export type FocoDeBandeja = { motivo: MotivoDeBandeja | null; caso: string | null };

export function leerFocoDeBandeja(foco: string | null | undefined): FocoDeBandeja {
  const valor = String(foco ?? "").trim();
  if (!valor) return { motivo: null, caso: null };
  if (esMotivoDeBandeja(valor)) return { motivo: valor, caso: null };
  const corte = valor.indexOf(":");
  const cabeza = corte > 0 ? valor.slice(0, corte) : "";
  if (esMotivoDeBandeja(cabeza)) return { motivo: cabeza, caso: valor.slice(corte + 1).trim() || null };
  return { motivo: null, caso: valor };
}

export function focoDeBandeja(motivo: MotivoDeBandeja | null, caso: string | null): string | null {
  if (motivo && caso) return `${motivo}:${caso}`;
  return motivo ?? caso;
}

/** Cómo viaja un caso en `foco`: la etiqueta del formulario ("55d44a44") o, en un caso de UMP entera, su id. */
export function claveDeCaso(caso: Pick<CasoDeBandeja, "id" | "responseId" | "etiqueta">): string {
  return caso.responseId ? caso.etiqueta : caso.id;
}

/** El caso que nombra `foco`: por su clave, por el formulario entero o por el id del caso. */
export function casoEnFoco<T extends Pick<CasoDeBandeja, "id" | "responseId" | "etiqueta">>(casos: readonly T[], clave: string | null): T | null {
  if (!clave) return null;
  return casos.find((caso) => claveDeCaso(caso) === clave || (caso.responseId !== "" && caso.responseId === clave) || caso.id === clave) ?? null;
}
