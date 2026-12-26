import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { territorialDurationOperationalStatusFromValues } from "../../../territorialDuration";
import { diaYMes, fmt, nombreDeDistrito, numeroDeUmp, pctEntero, rotuloDeAplicador } from "../rotulos";
import { casosUnicos, motivoDe, partesDelAplicador, ROTULO_DE_MOTIVO } from "./bandejaModel";

/**
 * Control › Equipo (territorial.md §3.8): una fila por código de aplicador.
 * Estado, recibidas, cuentan, UMP y distritos salen de
 * `production_annulments$responsibles`; las señales (GPS observado, menos de 5
 * min, cuentan por día) de `response_audit` por `pulso_code`, y los casos en
 * observación de `internal_queries$review_cases` con la regla de la bandeja
 * (`casosUnicos`: cada respuesta una vez, por su motivo principal, sin las UMP
 * iniciadas incompletas). Cada fuente puede faltar según el corte: lo que
 * falta queda `null`, no cero.
 */

export type SenalDeCodigo = { tipo: string; rotulo: string; casos: number };

export type FilaDeEquipo = {
  clave: string;
  codigo: string;
  /** El nombre sin el código ("Ana Ramirez"); vacío si la etiqueta solo trae el código. */
  nombre: string;
  aplicador: string;
  anulado: boolean;
  recibidas: number;
  /** Efectivas validadas no anuladas, por quien envió; `null` en un corte que no las trae. */
  cuentan: number | null;
  umps: number;
  /** UMP con al menos una respuesta suya; null en un corte que no lo trae. */
  umpsConEntrevistas: number | null;
  distritos: string[];
  gpsObservado: { casos: number; base: number; texto: string } | null;
  cortas: number | null;
  /** Cuentan por día, sobre el eje común `dias`. */
  porDia: number[] | null;
  ultimo: string;
  /** La misma fecha como la trae el motor, para su forma completa. */
  ultimoIso?: string;
  /** Casos en observación del código, con la regla de la bandeja. */
  enObservacion: number | null;
  /** Sus casos por motivo principal. */
  senales: SenalDeCodigo[];
  umpsConSenal: Array<{ ump: string; casos: number }>;
};

export type ModeloEquipo = {
  filas: FilaDeEquipo[];
  dias: string[];
  conAuditoria: boolean;
  conBandeja: boolean;
};

function n(valor: unknown): number {
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : 0;
}

function codigoDe(valor: unknown): string {
  return String(valor ?? "").trim().toUpperCase();
}

export function construirEquipo(
  consultas: MonitoreoTerritorialDashboard | null | undefined,
  validacion: MonitoreoTerritorialDashboard | null | undefined,
): ModeloEquipo {
  const responsables = consultas?.production_annulments?.responsibles ?? validacion?.production_annulments?.responsibles ?? [];
  const auditoria = Array.isArray(validacion?.response_audit) ? validacion.response_audit : [];
  const casos = casosUnicos(consultas?.internal_queries?.review_cases ?? []);
  const conAuditoria = auditoria.length > 0;
  const conBandeja = Array.isArray(consultas?.internal_queries?.review_cases);
  const dias = [...new Set(auditoria.map((fila) => String(fila.submission_date_iso ?? "")).filter(Boolean))].sort();

  const filas: FilaDeEquipo[] = responsables.map((responsable) => {
    const codigo = codigoDe(responsable.pulso_code) || codigoDe(String(responsable.label).split("\u00b7")[0]);
    const propias = auditoria.filter((fila) => codigoDe(fila.pulso_code) === codigo);
    const conGps = propias.filter((fila) => fila.geo_estado !== "geo_sin_gps" && fila.geo_estado !== "geo_sin_cruce");
    const observado = conGps.filter((fila) => fila.geo_estado === "geo_revision" || fila.geo_estado === "geo_no_defendible").length;
    const cortas = propias.filter((fila) => {
      const segundos = Number(fila.duration_seconds);
      return territorialDurationOperationalStatusFromValues({
        seconds: Number.isFinite(segundos) && segundos > 0 ? segundos : null,
        durationStatus: fila.duration_status,
        durationOperationalStatus: fila.duration_operational_status,
      }) !== "normal";
    }).length;
    const porDia = dias.map((dia) => propias.filter((fila) => fila.submission_date_iso === dia && fila.advance_valid !== false).length);
    const enObservacion = casos.filter((caso) => codigoDe(caso.pulso_code) === codigo);
    const porMotivo = new Map<string, number>();
    const porUmp = new Map<string, number>();
    for (const caso of enObservacion) {
      const motivo = motivoDe(caso) ?? "registro";
      porMotivo.set(motivo, (porMotivo.get(motivo) ?? 0) + 1);
      const ump = numeroDeUmp(caso.ump);
      if (ump) porUmp.set(ump, (porUmp.get(ump) ?? 0) + 1);
    }
    const aplicador = rotuloDeAplicador(responsable.label);
    const nombre = partesDelAplicador(aplicador).nombre;
    return {
      clave: String(responsable.key),
      codigo,
      nombre: codigoDe(nombre) === codigo || nombre === "—" ? "" : nombre,
      aplicador,
      anulado: String(responsable.status ?? "").toLowerCase() === "anulado",
      recibidas: Math.round(n(responsable.responses)),
      // La base del avance (efectivas validadas no anuladas). Un corte anterior
      // al 1 nov sólo trae `valid_responses` (efectiva de la plataforma): no se
      // usa en su lugar, para no rotular consentimientos como validadas.
      cuentan: responsable.advance_valid_responses == null ? null : Math.round(n(responsable.advance_valid_responses)),
      umps: Math.round(n(responsable.umps)),
      umpsConEntrevistas: responsable.umps_con_casos == null ? null : Math.round(n(responsable.umps_con_casos)),
      distritos: String(responsable.districts ?? "").split("\u00b7").map((item) => item.trim()).filter(Boolean).map(nombreDeDistrito),
      // N54: sin ningún GPS cruzable no hay proporción que dibujar (una barra vacía con "—").
      gpsObservado: conAuditoria && conGps.length > 0 ? { casos: observado, base: conGps.length, texto: pctEntero(observado, conGps.length) } : null,
      cortas: conAuditoria ? cortas : null,
      porDia: conAuditoria ? porDia : null,
      ultimo: diaYMes(responsable.latest_activity),
      ultimoIso: String(responsable.latest_activity ?? ""),
      enObservacion: conBandeja ? enObservacion.length : null,
      senales: [...porMotivo.entries()]
        .map(([tipo, cantidad]) => ({ tipo, rotulo: ROTULO_DE_MOTIVO[tipo as keyof typeof ROTULO_DE_MOTIVO] ?? ROTULO_DE_MOTIVO.registro, casos: cantidad }))
        .sort((a, b) => b.casos - a.casos),
      umpsConSenal: [...porUmp.entries()]
        .map(([ump, cantidad]) => ({ ump, casos: cantidad }))
        .sort((a, b) => b.casos - a.casos || Number(a.ump) - Number(b.ump)),
    };
  });
  filas.sort((a, b) => Number(a.anulado) - Number(b.anulado) || (b.enObservacion ?? 0) - (a.enObservacion ?? 0) || (b.cuentan ?? 0) - (a.cuentan ?? 0));
  return { filas, dias, conAuditoria, conBandeja };
}

/**
 * Distritos de un código en la tabla (M14, 16/11): uno se nombra; dos o más se
 * cuentan ("4 distritos") y la lista entera va en el `title` y en el
 * inspector. Unidos con comas envolvían hasta seis líneas por fila.
 */
export function rotuloDeDistritos(distritos: readonly string[]): { texto: string; titulo: string } {
  if (!distritos.length) return { texto: "—", titulo: "" };
  if (distritos.length === 1) return { texto: distritos[0], titulo: distritos[0] };
  return { texto: `${fmt(distritos.length)} distritos`, titulo: distritos.join(", ") };
}

/** Estado de la fila solo cuando es la excepción: "Activo" en casi todas las filas era ruido. */
export function estadoDeExcepcion(fila: Pick<FilaDeEquipo, "anulado">): string | null {
  return fila.anulado ? "Producción anulada" : null;
}
