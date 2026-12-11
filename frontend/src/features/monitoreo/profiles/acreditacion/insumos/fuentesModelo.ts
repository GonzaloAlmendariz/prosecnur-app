/**
 * Insumos › Fuentes (ficha I2): qué está conectado y por qué canal entra.
 * Maestro de fuentes agrupadas por público y detalle con sus recopiladores.
 * Las respuestas y efectivas de cada recopilador salen del cruce
 * (`internal_queries.totals.collector`), no del metadato de la plataforma, que
 * se desactualiza (H3). Puro y con test.
 */

import type { MonitoreoInternalQueryTotal, MonitoreoLinkCollector, MonitoreoSource } from "../../../../../api/client";
import type { MonitoreoActorUnit } from "../../../../../api/monitoreo";
import { nombreDeFuente, servicioDeFuente } from "../../../fuentes/enlacesDeFuente";
import { elencoVisible } from "../../../fuentes/rosterDeActores";
import { acreditacionCollectorPlatformName, acreditacionCollectorsForSource, acreditacionSourceActor, acreditacionSourceResponseCount, type AcreditacionCollectorRow } from "../AcreditacionSourcesModel";
import { acreditacionChannelLabel } from "../fuentes/canales";
import { ROTULO_DEL_CANAL, canalesDesde } from "../fuentes/canalesDelPublicoModelo";
import { fmt, normalizeSourceMatch } from "../formato";
import { enumerar } from "../../../../../lib/enumerar";
import { esPadronPorColumna, publicosDelMapa } from "./publicosModelo";

/** El grupo del padrón que trae a todos los públicos por su columna de público. */
export const TODOS_LOS_PUBLICOS = "Todos los públicos";

export type PapelDeFuente = "padron" | "respuestas" | "barrido" | "control";

const PAPEL: Record<PapelDeFuente, string> = { padron: "Padrón", respuestas: "Respuestas", barrido: "Barrido", control: "Control de campo" };

export type FuenteDelMaestro = {
  id: string;
  nombre: string;
  servicio: string;
  papel: PapelDeFuente;
  papelRotulo: string;
  publico: string;
  activa: boolean;
  filas: number | null;
  ultimaLectura: string | null;
  fuente: MonitoreoSource;
};

export type GrupoDeFuentes = { publico: string; fuentes: FuenteDelMaestro[] };

export type RecopiladorDelDetalle = {
  fila: AcreditacionCollectorRow;
  nombre: string;
  tipo: string;
  canal: string;
  incluido: boolean;
  respuestas: number | null;
  efectivas: number | null;
  /** El mismo nombre aparece en otra encuesta: el cruce no los distingue. */
  ambiguo: boolean;
};

/** Cómo se llama el tipo de recopilador de SurveyMonkey, dicho para el equipo. */
export function tipoDeRecopilador(value: string) {
  const normalized = normalizeSourceMatch(value);
  if (normalized === "email") return "Envío por correo";
  if (normalized === "weblink" || normalized === "web_link" || normalized === "web link") return "Link abierto";
  if (normalized === "sms") return "SMS";
  return value || "Enlace";
}

export function papelDe(fuente: MonitoreoSource): PapelDeFuente {
  if (fuente.role === "universo") return "padron";
  if (fuente.role === "barrido") return "barrido";
  // El formulario de control de campo (auditoría) no son respuestas de la encuesta: no cuenta en el avance.
  if (fuente.role === "auditoria") return "control";
  return "respuestas";
}

const ORDEN_DE_PAPEL: Record<PapelDeFuente, number> = { padron: 0, respuestas: 1, barrido: 2, control: 3 };

/**
 * `personasPorPublico` (clave normalizada → personas del padrón, de
 * `/api/monitoreo/cuotas`) completa las filas de un padrón de Google Sheets,
 * que no deja contador de lectura: sin él la fuente decía «—» mientras
 * Insumos › Públicos contaba sus personas.
 */
export function fuentesPorPublico(
  fuentes: readonly MonitoreoSource[],
  recopiladores: MonitoreoLinkCollector[] = [],
  personasPorPublico: ReadonlyMap<string, number> | null = null,
): GrupoDeFuentes[] {
  const grupos = new Map<string, FuenteDelMaestro[]>();
  for (const fuente of fuentes) {
    const papel = papelDe(fuente);
    const porColumna = esPadronPorColumna(fuente);
    const publico = acreditacionSourceActor(fuente) || (porColumna ? TODOS_LOS_PUBLICOS : "Sin público");
    const leidas = Math.max(Number(fuente.sync_cursor?.fetched_count) || 0, Number(fuente.sync_cursor?.remote_total) || 0);
    const personasDelPadron = porColumna
      ? [...(personasPorPublico?.values() ?? [])].reduce((suma, n) => suma + n, 0)
      : personasPorPublico?.get(normalizeSourceMatch(publico)) ?? 0;
    const delPadron = papel === "padron" && !leidas ? personasDelPadron : 0;
    const filas = papel === "respuestas" ? acreditacionSourceResponseCount(fuente, recopiladores) : leidas || delPadron;
    const item: FuenteDelMaestro = {
      id: fuente.id,
      nombre: nombreDeFuente(fuente),
      servicio: servicioDeFuente(fuente),
      papel,
      papelRotulo: PAPEL[papel],
      publico,
      activa: fuente.enabled !== false,
      filas: filas > 0 ? filas : null,
      ultimaLectura: fuente.last_sync_at || null,
      fuente,
    };
    grupos.set(publico, [...(grupos.get(publico) ?? []), item]);
  }
  return [...grupos]
    .map(([publico, lista]) => ({
      publico,
      fuentes: lista.sort((a, b) => ORDEN_DE_PAPEL[a.papel] - ORDEN_DE_PAPEL[b.papel] || a.nombre.localeCompare(b.nombre, "es")),
    }))
    .sort((a, b) =>
      Number(b.publico === TODOS_LOS_PUBLICOS) - Number(a.publico === TODOS_LOS_PUBLICOS) ||
      Number(a.publico === "Sin público") - Number(b.publico === "Sin público") ||
      a.publico.localeCompare(b.publico, "es"));
}

/**
 * Si el público ya tiene padrón aunque no esté en su grupo: un padrón activo por
 * columna trae a todos, y un padrón repartido trae a los públicos de su mapa.
 * Es la misma regla de Insumos › Públicos (`padronesPorPublico`).
 */
export function publicoConPadronCompartido(publico: string, fuentes: readonly MonitoreoSource[]): boolean {
  const clave = normalizeSourceMatch(publico);
  return fuentes.some((fuente) => fuente.enabled !== false && String(fuente.role ?? "") === "universo" &&
    (esPadronPorColumna(fuente) || publicosDelMapa(fuente).some((otro) => normalizeSourceMatch(otro) === clave)));
}

/** Los recopiladores con nombre en la plataforma, con sus cifras del cruce. */
export function recopiladoresDeLaFuente(
  fuente: MonitoreoSource,
  borrador: MonitoreoLinkCollector[],
  totales: readonly MonitoreoInternalQueryTotal[] | null,
  todasLasFuentes: readonly MonitoreoSource[],
): RecopiladorDelDetalle[] {
  const filas = acreditacionCollectorsForSource(fuente, borrador).filter((fila) => fila.hasPlatformMetadata);
  const porNombre = new Map<string, MonitoreoInternalQueryTotal>();
  for (const total of totales ?? []) {
    const clave = normalizeSourceMatch(total.collector);
    if (clave) porNombre.set(clave, total);
  }
  const vecesDelNombre = new Map<string, number>();
  for (const otra of todasLasFuentes) {
    for (const recopilador of otra.collectors ?? []) {
      const clave = normalizeSourceMatch(acreditacionCollectorPlatformName(recopilador));
      if (clave) vecesDelNombre.set(clave, (vecesDelNombre.get(clave) ?? 0) + 1);
    }
  }
  return filas.map((fila) => {
    const claves = [fila.platformName, fila.alias].map(normalizeSourceMatch).filter(Boolean);
    const ambiguo = claves.some((clave) => (vecesDelNombre.get(clave) ?? 0) > 1);
    const total = ambiguo || !totales ? undefined : claves.map((clave) => porNombre.get(clave)).find(Boolean);
    return {
      fila,
      nombre: fila.alias && fila.alias !== fila.platformName ? fila.alias : fila.platformName,
      tipo: tipoDeRecopilador(fila.collectorType),
      canal: fila.channel ? acreditacionChannelLabel(fila.channel) : "Sin canal",
      incluido: fila.enabled,
      respuestas: totales && !ambiguo ? total?.total ?? 0 : null,
      efectivas: totales && !ambiguo ? total?.efectivas ?? 0 : null,
      ambiguo,
    };
  });
}

/** Firma del borrador para saber si hay algo sin guardar. */
export function firmaDeRecopiladores(lista: readonly MonitoreoLinkCollector[]) {
  return lista
    .map((item) => `${item.source_id}:${item.collector_id}:${item.enabled}:${item.collector_name}:${item.channel}:${item.operational_use}`)
    .sort()
    .join("|");
}

/** El canal de una encuesta tal como lo declara Material de campo para su público. */
export type CanalSegunMaterial = {
  /** "Correo", o "Correo y Telefónico (2 rondas)". */
  texto: string;
  /** false: el público no tiene rondas en Material y se abre solo correo. */
  declarado: boolean;
  /** El público del elenco (`units[].id`), para abrir sus canales en Material. */
  unidadId: string | null;
};

/**
 * Monitoreo no declara canales: los lee de Material de campo (units[].canales,
 * ADR 0125 §5). Un público sin rondas declaradas recibe solo correo, que es lo
 * que Material abre por omisión.
 */
export function canalSegunMaterial(publico: string, unidades: readonly MonitoreoActorUnit[]): CanalSegunMaterial {
  const clave = normalizeSourceMatch(publico);
  const unidad = clave
    ? unidades.find((item) => normalizeSourceMatch(item.actor) === clave) ?? unidades.find((item) => normalizeSourceMatch(item.label) === clave) ?? null
    : null;
  const canales = unidad ? canalesDesde(unidad) : [];
  if (!canales.length) return { texto: ROTULO_DEL_CANAL.correo, declarado: false, unidadId: unidad?.id ?? null };
  const rotulos = [...new Set(canales.map((item) => ROTULO_DEL_CANAL[item.canal]))];
  const texto = rotulos.length === 1 && canales.length === 1
    ? rotulos[0]
    : `${enumerar(rotulos)} (${fmt(canales.length)} ${canales.length === 1 ? "ronda" : "rondas"})`;
  return { texto, declarado: true, unidadId: unidad?.id ?? null };
}

/** Dirección de los canales del público en Material de campo (panel del Plan del estudio). */
export function rutaDeCanalesEnMaterial(unidadId: string | null): string {
  const params = new URLSearchParams({ panel: "canales-publicos" });
  if (unidadId) params.set("foco", unidadId);
  return `/material-campo?${params.toString()}`;
}

/**
 * Los públicos a los que se puede reasignar una encuesta: los declarados más los
 * que solo viven en fuentes conectadas, el mismo elenco que "Conectar fuente".
 */
export function publicosParaElegir(unidades: readonly MonitoreoActorUnit[], sources: readonly MonitoreoSource[]): string[] {
  return elencoVisible(unidades, sources).map((unit) => unit.actor || unit.label).filter(Boolean);
}
