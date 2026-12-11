/**
 * Insumos › Públicos (ficha I1): quiénes responden y contra qué padrón.
 * Modelo puro sobre las fuentes del proyecto y el estado de cuotas
 * (`/api/monitoreo/cuotas`: personas por público y variables elegibles).
 * Lo que la app no recibe —las columnas del padrón con su completitud— no se
 * dibuja.
 */

import type { MonitoreoSource } from "../../../../../api/client";
import type { MonitoreoCuotaPublico } from "../../../../../api/monitoreoCuotas";
import type { MonitoreoActorUnit } from "../../../../../api/client";
import { actorDeLaFuente, basesDelActor, claveDeActor, type BasesDelPublico } from "../../../fuentes/rosterDeActores";
import { acreditacionSourceChannel } from "../AcreditacionSourcesModel";
import { acreditacionChannelLabel } from "../fuentes/canales";

export type CeldaDeCanal = { canal: string; fuentes: number; servicios: string[] };

export type PadronDelPublico = {
  publico: string;
  padrones: MonitoreoSource[];
  encuestas: MonitoreoSource[];
  barridos: MonitoreoSource[];
  canales: string[];
  personas: number | null;
  variables: Array<{ variable: string; categorias: number | null }>;
  /** Qué bases pide este público según sus canales por ronda (Material de campo). */
  bases: BasesDelPublico;
};

const SERVICIO: Record<string, string> = { google_sheets: "Google Sheets", surveymonkey: "SurveyMonkey", kobo: "Kobo" };

/**
 * El nombre de una fuente tal como se muestra: sin el prefijo de papel que lleva
 * la etiqueta guardada («Universo · Profesores» -> «Profesores»). La etiqueta no se
 * toca porque el motor lee de ella el público; lo que cambia es la lectura.
 */
export function nombreVisibleDeFuente(fuente: MonitoreoSource): string {
  const crudo = [fuente.label, fuente.survey_title, fuente.id].map((valor) => String(valor ?? "").trim()).find(Boolean) ?? "";
  // Sólo se quita el papel del inicio; el resto del nombre queda tal cual se escribió.
  const papel = crudo.match(/^(universo|padr[oó]n|base)\s+[·•|]\s+/i);
  const resto = papel ? crudo.slice(papel[0].length).trim() : "";
  return resto || crudo;
}

/** ¿El nombre visible de la fuente no dice más que el público? Entonces basta el servicio. */
export function fuenteRepiteAlPublico(fuente: MonitoreoSource, publico: string): boolean {
  const normal = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
  return normal(nombreVisibleDeFuente(fuente)) === normal(publico);
}

export function servicioDe(fuente: MonitoreoSource) {
  return SERVICIO[String(fuente.kind ?? "")] ?? "Fuente";
}

/** El canal con que entra una fuente de respuestas, dicho como lo dice el estudio. */
export function canalDeFuente(fuente: MonitoreoSource): string {
  const crudo = acreditacionSourceChannel(fuente);
  const rotulo = crudo ? acreditacionChannelLabel(crudo) : "";
  return rotulo && rotulo !== "Sin canal" ? rotulo : crudo || "Sin canal";
}

/** Los públicos a los que un padrón repartido manda filas (`actor_map`). */
export function publicosDelMapa(fuente: MonitoreoSource): string[] {
  const mapa = fuente.actor_map;
  if (!mapa || Array.isArray(mapa) || typeof mapa !== "object") return [];
  return [...new Set(Object.values(mapa).map((valor) => String(valor ?? "").trim()).filter(Boolean))];
}

/**
 * Un padrón con columna de público y sin mapa ni público propio: cada valor de
 * esa columna es un público (`monitoreo_apply_source_dimension_vars`). Un solo
 * padrón trae a todos los públicos del estudio.
 */
export function esPadronPorColumna(fuente: MonitoreoSource): boolean {
  return String(fuente.role ?? "") === "universo" &&
    String(fuente.actor_var ?? "").trim() !== "" &&
    publicosDelMapa(fuente).length === 0 &&
    actorDeLaFuente(fuente) === "";
}

export function padronesPorPublico(
  publicos: readonly string[],
  fuentes: readonly MonitoreoSource[],
  cuotas: readonly MonitoreoCuotaPublico[],
  /** El elenco con sus canales: decide si el público pide padrón, barrido o los dos. */
  unidades: readonly MonitoreoActorUnit[] = [],
): PadronDelPublico[] {
  const activas = fuentes.filter((fuente) => fuente.enabled !== false);
  const porColumna = activas.filter(esPadronPorColumna);
  return publicos.map((publico) => {
    const clave = claveDeActor(publico);
    const cuota = cuotas.find((item) => claveDeActor(item.actor) === clave);
    // Un padrón repartido (E10) también es el padrón de los públicos de su mapa, y
    // la encuesta de su público que hereda el público de la fila los alimenta.
    const repartidos = activas.filter((fuente) => String(fuente.role ?? "") === "universo" && publicosDelMapa(fuente).some((otro) => claveDeActor(otro) === clave));
    // Con la columna de público sin mapa, el padrón es de este público si le
    // trae personas (su universo sale de ese padrón).
    const delPadronPorColumna = porColumna.length > 0 && (cuota?.universo ?? 0) > 0 ? porColumna : [];
    const origenes = new Set(repartidos.map((fuente) => claveDeActor(actorDeLaFuente(fuente))));
    const propias = activas.filter((fuente) => claveDeActor(actorDeLaFuente(fuente)) === clave);
    const heredadas = activas.filter((fuente) => fuente.actor_por_padron && String(fuente.role ?? "") === "respuestas" &&
      (origenes.has(claveDeActor(actorDeLaFuente(fuente))) || delPadronPorColumna.length > 0));
    const encuestas = [...new Set([...propias, ...heredadas])].filter((fuente) => String(fuente.role ?? "") === "respuestas");
    return {
      publico,
      padrones: [...propias.filter((fuente) => String(fuente.role ?? "") === "universo"), ...repartidos, ...delPadronPorColumna],
      encuestas,
      barridos: propias.filter((fuente) => String(fuente.role ?? "") === "barrido"),
      canales: [...new Set(encuestas.map(canalDeFuente))],
      personas: cuota?.universo ?? null,
      variables: cuota?.variables ?? [],
      bases: basesDelActor(unidades, publico),
    };
  });
}

/** Columnas de la matriz «Por dónde entra cada público»: el barrido y cada canal visto. */
export function canalesDeLaMatriz(filas: readonly PadronDelPublico[]): string[] {
  const canales = [...new Set(filas.flatMap((fila) => fila.canales))].sort((a, b) => a.localeCompare(b, "es"));
  return filas.some((fila) => fila.barridos.length) ? ["Barrido", ...canales] : canales;
}

export function celda(fila: PadronDelPublico, canal: string): CeldaDeCanal {
  const fuentes = canal === "Barrido" ? fila.barridos : fila.encuestas.filter((fuente) => canalDeFuente(fuente) === canal);
  return { canal, fuentes: fuentes.length, servicios: [...new Set(fuentes.map(servicioDe))] };
}

/**
 * Qué dice la columna del padrón cuando el público no tiene uno. Un público que
 * solo se llama no lo necesita: su barrido dice a quién se llama y el motor lo
 * usa como su base. Solo cuando la base falta de verdad es un pendiente.
 */
export function estadoSinPadron(fila: Pick<PadronDelPublico, "bases" | "barridos">): { texto: string; tono: "info" | "warn"; detalle: string } {
  if (!fila.bases.padron && fila.barridos.length) {
    return { texto: "Lo cubre el barrido", tono: "info", detalle: "Este público solo se llama: su hoja de barrido dice a quién se llama y es la base de su avance." };
  }
  if (!fila.bases.padron) {
    return { texto: "Falta el barrido", tono: "warn", detalle: "Este público solo se llama: no necesita padrón, pero sí su hoja de barrido, que es la base de su avance." };
  }
  return { texto: "Sin padrón", tono: "warn", detalle: "Este público no tiene padrón: sin él no hay contra qué medir su avance." };
}
