import type { MonitoreoAulasDashboard } from "../../../../../api/monitoreo";
import { aulaAplicada } from "../aulaAplicada";
import { avanceCuota } from "../avanceCuota";
import { FUERA } from "../cierrePorAgenda";
import { fmt, pctPerfil } from "../kpisDeAulas";
import { esVisitaComprometida } from "../visitaComprometida";
import { nombreDelGrupo, type EjeDelResumen } from "./resumenAulasModelo";

/**
 * Avance › Por facultad: si las aulas agendadas alcanzan para lo que falta.
 *
 * El rendimiento sale de las aulas ya aplicadas de la misma facultad: sus
 * efectivas entre sus alumnos. Aplicado a los alumnos de las agendadas da el
 * extremo alto; con el del aula que menos rindió, el bajo. Se publica el rango
 * y no una cifra, porque con pocas aulas el promedio se mueve mucho, y con
 * menos de tres no se calcula. Sólo informa: no activa ninguna reserva.
 */

export const AULAS_MINIMAS_PARA_ESPERAR = 3;

export type AulaPendiente = { codigo: string; fecha: string; alumnos: number };

export type LecturaDeEsperadas = "alcanza" | "puede" | "no-alcanza" | "sin-agenda" | "sin-calculo";

export type EsperadasDelGrupo = {
  clave: string;
  valor: string;
  nombre: string;
  faltan: number;
  logradas: number;
  cuota: number;
  aulas: AulaPendiente[];
  alumnos: number;
  aplicadas: number;
  /** Rendimiento observado, de 0 a 1; `null` con menos de tres aulas aplicadas. */
  rendimiento: number | null;
  rendimientoMinimo: number | null;
  desde: number | null;
  hasta: number | null;
  lectura: LecturaDeEsperadas;
};

const texto = (v: unknown) => (v == null ? "" : String(v)).trim();
const numero = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const clave = (v: unknown) => texto(v).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").toUpperCase();

/** Sólo los grupos a los que les falta, el que más falta primero. */
export function efectivasEsperadas(
  dashboard: MonitoreoAulasDashboard | null,
  eje: EjeDelResumen & { columna: string },
): EsperadasDelGrupo[] {
  const bloque = dashboard?.avance_cuota;
  const agenda = dashboard?.agenda;
  // Con el eje en la persona (nivel, sexo) un aula no pertenece a un solo grupo.
  if (!bloque || !Array.isArray(agenda) || (bloque.eje?.atribucion ?? "aula") === "persona") return [];
  const porGrupo = new Map<string, Array<Record<string, unknown>>>();
  for (const cruda of agenda) {
    const fila = cruda as unknown as Record<string, unknown>;
    const grupo = clave(fila[eje.columna]);
    if (!grupo) continue;
    const lista = porGrupo.get(grupo) ?? [];
    lista.push(fila);
    porGrupo.set(grupo, lista);
  }

  return avanceCuota(bloque).filas
    .filter((f) => f.cuota != null && f.brecha > 0)
    .map((f): EsperadasDelGrupo => {
      const filas = porGrupo.get(clave(f.facultad)) ?? [];
      const aplicadas = filas
        .filter((fila) => aulaAplicada(fila) && numero(fila.eligible_n) > 0)
        .map((fila) => ({ alumnos: numero(fila.eligible_n), efectivas: numero(fila.respuestas_validas) }));
      const aulas = filas
        .filter((fila) => !aulaAplicada(fila) && texto(fila.scheduled_date) !== "" && esVisitaComprometida(fila.sample_status)
          && !FUERA.has(texto(fila.operational_status).toLowerCase()))
        .map((fila) => ({ codigo: texto(fila.operational_code), fecha: texto(fila.scheduled_date).slice(0, 10), alumnos: numero(fila.eligible_n) }))
        .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.codigo.localeCompare(b.codigo, "es", { numeric: true }));
      const alumnos = aulas.reduce((suma, aula) => suma + aula.alumnos, 0);
      const base = aplicadas.reduce((suma, aula) => suma + aula.alumnos, 0);
      const calcula = aplicadas.length >= AULAS_MINIMAS_PARA_ESPERAR && base > 0;
      const rendimiento = calcula ? aplicadas.reduce((suma, aula) => suma + aula.efectivas, 0) / base : null;
      const rendimientoMinimo = calcula ? Math.min(...aplicadas.map((aula) => aula.efectivas / aula.alumnos)) : null;
      const faltan = Math.ceil(f.brecha - 1e-9);
      const hasta = rendimiento == null ? null : Math.round(alumnos * rendimiento);
      const desde = rendimientoMinimo == null ? null : Math.round(alumnos * rendimientoMinimo);
      const lectura: LecturaDeEsperadas = !aulas.length
        ? "sin-agenda"
        : desde == null || hasta == null
          ? "sin-calculo"
          : desde >= faltan ? "alcanza" : hasta >= faltan ? "puede" : "no-alcanza";
      return {
        clave: f.clave, valor: f.facultad, nombre: nombreDelGrupo(f.facultad, eje), faltan,
        logradas: f.validas, cuota: f.cuota as number, aulas, alumnos, aplicadas: aplicadas.length,
        rendimiento, rendimientoMinimo, desde, hasta, lectura,
      };
    })
    .sort((a, b) => b.faltan - a.faltan || a.nombre.localeCompare(b.nombre, "es"));
}

const aulasEnPalabras = (n: number) => `${fmt(n)} ${n === 1 ? "aula" : "aulas"}`;

export function fraseDeEsperadas(g: EsperadasDelGrupo): string {
  if (g.lectura === "sin-agenda") return "Sin aulas agendadas.";
  const agendadas = g.aulas.length === 1 ? "El aula agendada" : `Las ${aulasEnPalabras(g.aulas.length)} agendadas`;
  if (g.desde == null || g.hasta == null) {
    return `${agendadas} ${g.aulas.length === 1 ? "tiene" : "tienen"} ${fmt(g.alumnos)} alumnos. Con ${aulasEnPalabras(g.aplicadas)} ${g.aplicadas === 1 ? "aplicada" : "aplicadas"} no se calcula lo esperado.`;
  }
  const rango = g.desde === g.hasta ? fmt(g.hasta) : `entre ${fmt(g.desde)} y ${fmt(g.hasta)}`;
  return `${agendadas} ${g.aulas.length === 1 ? "daría" : "darían"} ${rango}.`;
}

export function fraseDelRendimiento(g: EsperadasDelGrupo): string | null {
  if (g.rendimiento == null || g.rendimientoMinimo == null) return null;
  return `Rendimiento observado en ${aulasEnPalabras(g.aplicadas)}: ${pctPerfil(100 * g.rendimiento)}, y ${pctPerfil(100 * g.rendimientoMinimo)} en el aula más baja.`;
}
