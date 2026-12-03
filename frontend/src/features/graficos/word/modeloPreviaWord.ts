// Estado del cuerpo de la vista previa del Word (P1 de la segunda pasada, 2026-11-14). Antes el cuerpo pintaba por
// condiciones sueltas y dos casos quedaban en blanco: el panel abierto por enlace con un motivo (sin base preparada o
// sin láminas), que nunca genera, y el primer cuadro antes de que el job tuviera id. Aquí cada combinación de fase y
// motivo cae en una sola rama. Puro.

import type { JobProgress } from "../../../api/jobs";
import type { FaseVistaPrevia } from "../estilo/estiloUiStore";

export type CausaSinPrevia = "sin-base" | "sin-laminas";

export type CuerpoPreviaWord =
  | { tipo: "sin-previa"; causa: CausaSinPrevia; titulo: string }
  | { tipo: "esperando" }
  | { tipo: "generando"; jobId: string }
  | { tipo: "convirtiendo"; jobId: string }
  | { tipo: "error"; mensaje: string }
  | { tipo: "sin-paginas"; mensaje: string }
  | { tipo: "paginas" };

const MENSAJE_ERROR = "No se pudo generar el Word.";
export const MENSAJE_SIN_PAGINAS = "La conversión no devolvió páginas. El Word exportado se abre para revisarlo.";

/** La causa que impide generar, en el mismo orden que `motivoSinVistaPrevia`: sin base preparada no hay Word. */
export function causaSinPrevia(prepOk: boolean, laminas: number): CausaSinPrevia | null {
  if (!prepOk) return "sin-base";
  if (laminas === 0) return "sin-laminas";
  return null;
}

const TITULOS: Readonly<Record<CausaSinPrevia, string>> = {
  "sin-base": "Base sin preparar",
  "sin-laminas": "Informe sin láminas",
};

export function cuerpoPreviaWord(e: {
  fase: FaseVistaPrevia; jobId: string | null; paginas: number; mensaje: string; causa: CausaSinPrevia | null;
}): CuerpoPreviaWord {
  if (e.fase === "exportando") return e.jobId ? { tipo: "generando", jobId: e.jobId } : { tipo: "esperando" };
  if (e.fase === "convirtiendo") return e.jobId ? { tipo: "convirtiendo", jobId: e.jobId } : { tipo: "esperando" };
  // Con un motivo, lo que se vea de antes ya no corresponde al informe: manda la causa.
  if (e.causa) return { tipo: "sin-previa", causa: e.causa, titulo: TITULOS[e.causa] };
  if (e.fase === "error") return { tipo: "error", mensaje: e.mensaje || MENSAJE_ERROR };
  if (e.fase === "lista") return e.paginas > 0 ? { tipo: "paginas" } : { tipo: "sin-paginas", mensaje: e.mensaje || MENSAJE_SIN_PAGINAS };
  // Inactiva y sin motivo: el panel acaba de abrirse y el efecto que genera todavía no corrió.
  return { tipo: "esperando" };
}

/** Qué partes del pie del progreso tienen algo que decir (X1, H14). El rótulo del progreso ya nombra la operación. */
export type SenalDeProgreso = { porcentaje: boolean; mensaje: boolean };

// El worker arranca escribiendo "Trabajando..." (`jobs.R`): no dice nada que el rótulo no diga.
const MENSAJE_GENERICO = /^(trabajando)?[\s.…]*$/i;

export function senalDeProgreso(progreso: JobProgress | null): SenalDeProgreso {
  // Mismo criterio que `JobProgress`: hay porcentaje cuando el campo llega, aunque venga como texto.
  const porcentaje = progreso?.percent != null && Number.isFinite(Number(progreso.percent));
  const mensaje = !MENSAJE_GENERICO.test((progreso?.message ?? "").trim());
  return { porcentaje, mensaje };
}
