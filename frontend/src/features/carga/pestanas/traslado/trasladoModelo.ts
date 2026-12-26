import type {
  CargaMonitoreoHandoffStatus,
  ProcessingIntakeBindingInput,
  ProcessingIntakePayload,
  ProcessingIntakeRevision,
  PublicoDelTraslado,
  RespuestasExcluidas,
} from "../../../../api/client";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { handoffCount } from "../cargaPaginaModelo";

/** Una fila de la tabla: cuántas respuestas y si entran a la base. */
export type FilaDelTraslado = { id: string; respuestas: string; cantidad: number; entra: boolean };

export type TrasladoDeUnaFuente = {
  titulo: string;
  entran: number;
  total: number;
  filas: FilaDelTraslado[];
};

/** Lo que se lleva de una fuente, con la causa de lo que queda fuera. */
export function trasladoDeUnaFuente(estado: CargaMonitoreoHandoffStatus, fuenteId: string | null): TrasladoDeUnaFuente {
  const fuente = estado.sources?.find((f) => f.source_id === fuenteId) ?? estado.sources?.[0];
  const titulo = (fuente?.label || estado.source.label || "").trim() || "Trabajo de campo";
  if (!fuente) {
    const { validada, revision, no_defendible, processable, total } = estado.counts;
    const filas: FilaDelTraslado[] = [
      { id: "validada", respuestas: "Sin observación", cantidad: handoffCount(validada), entra: true },
      { id: "revision", respuestas: "En observación", cantidad: handoffCount(revision), entra: true },
      { id: "fuera", respuestas: "No cuentan para la meta", cantidad: handoffCount(no_defendible), entra: false },
    ];
    return { titulo, entran: handoffCount(processable), total: handoffCount(total), filas: filas.filter((f) => f.cantidad > 0) };
  }
  const entran = handoffCount(fuente.counts.processable);
  return {
    titulo,
    entran,
    total: handoffCount(fuente.counts.total),
    filas: [
      { id: "efectivas", respuestas: "Efectivas en Monitoreo", cantidad: entran, entra: true },
      ...(fuente.excluidas ?? []).map((e) => ({ id: e.motivo, respuestas: e.motivo, cantidad: e.respuestas, entra: false })),
    ],
  };
}

/** Suma por motivo lo que dejan fuera los públicos: "63 quedan fuera: 39 parciales y 24 rechazos". */
export function resumenDeExcluidas(publicos: readonly PublicoDelTraslado[]): string {
  const porMotivo = new Map<string, number>();
  for (const publico of publicos) {
    for (const { motivo, respuestas } of publico.excluidas) porMotivo.set(motivo, (porMotivo.get(motivo) ?? 0) + respuestas);
  }
  const partes: RespuestasExcluidas[] = [...porMotivo].map(([motivo, respuestas]) => ({ motivo, respuestas }))
    .sort((a, b) => b.respuestas - a.respuestas);
  const total = partes.reduce((suma, p) => suma + p.respuestas, 0);
  if (!total) return "";
  const textos = partes.map((p) => `${formatoConteo(p.respuestas)} ${enSingularSiEsUno(p)}`);
  const lista = textos.length > 1 ? `${textos.slice(0, -1).join(", ")} y ${textos[textos.length - 1]}` : textos[0];
  return `${total === 1 ? "1 respuesta queda" : `${formatoConteo(total)} respuestas quedan`} fuera: ${lista}.`;
}

function enSingularSiEsUno({ motivo, respuestas }: RespuestasExcluidas): string {
  const texto = motivo.charAt(0).toLowerCase() + motivo.slice(1);
  if (respuestas !== 1) return texto;
  const singular: Record<string, string> = {
    parciales: "parcial", rechazos: "rechazo", incompletas: "incompleta", "no aprobadas en Kobo": "no aprobada en Kobo",
  };
  return singular[texto] ?? texto;
}

/** Formularios que se pueden asignar: la última versión publicada de cada uno. */
export function formulariosAsignables(revisiones: readonly ProcessingIntakeRevision[]): ProcessingIntakeRevision[] {
  return revisiones.filter((r) => r.available && r.is_latest);
}

/**
 * El formulario propuesto para un público: el que ya tenía asignado, el publicado para ese público o, si el
 * estudio tiene uno solo sin público declarado, ese. Con varios posibles no se elige: la fila lo pide.
 */
export function formularioPropuesto(
  publico: Pick<PublicoDelTraslado, "actor_key">,
  asignables: readonly ProcessingIntakeRevision[],
  guardadas: readonly ProcessingIntakeBindingInput[],
): string {
  const guardada = guardadas.find((e) => e.actor_key === publico.actor_key);
  if (guardada && asignables.some((r) => r.revision_id === guardada.instrument_revision_id)) return guardada.instrument_revision_id;
  const suyos = asignables.filter((r) => r.source?.actor_key === publico.actor_key);
  if (suyos.length) return suyos.length === 1 ? suyos[0].revision_id : "";
  const generales = asignables.filter((r) => !r.source?.actor_key);
  return generales.length === 1 ? generales[0].revision_id : "";
}

/** Los públicos que se pueden llevar: con público declarado y al menos una efectiva. */
export function publicosTrasladables(publicos: readonly PublicoDelTraslado[]): PublicoDelTraslado[] {
  return publicos.filter((p) => p.actor_key !== "sin_actor" && p.efectivas > 0);
}

/** Si el formulario no declara la encuesta de SurveyMonkey de la que llegaron las respuestas del público. */
export function faltaVinculo(publico: PublicoDelTraslado, revision: string | undefined): boolean {
  return Boolean(revision && publico.formularios_sin_vinculo?.includes(revision));
}

/** Las asignaciones que se guardan antes de crear las bases. Conserva la identidad de las que ya existían. */
export function asignacionesDelTraslado(
  publicos: readonly PublicoDelTraslado[],
  formularios: Readonly<Record<string, string>>,
  plan: ProcessingIntakePayload,
  nuevoId: () => string,
): ProcessingIntakeBindingInput[] {
  return publicos.flatMap((publico) => {
    const revision = formularios[publico.actor_key];
    if (!revision) return [];
    const guardada = plan.intake.entries.find((e) => e.actor_key === publico.actor_key);
    const id = guardada?.entry_id ?? nuevoId();
    return [{
      entry_id: id,
      base: guardada?.base ?? `base_${id.replace(/[^a-zA-Z0-9]/gu, "").toLowerCase()}`,
      base_label: guardada?.base_label || publico.actor,
      actor_key: publico.actor_key,
      actor: publico.actor,
      instrument_revision_id: revision,
    }];
  });
}
