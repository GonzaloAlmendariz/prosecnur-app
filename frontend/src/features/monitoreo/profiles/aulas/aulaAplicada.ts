// Cuándo un curso-horario ya se aplicó: una sola definición para Contacto, Agenda, Rendimiento y Refuerzos.
//
// Las respuestas van primero porque son el hecho: el estado lo escribe una persona y llega tarde, así que un aula con
// su parte y sus encuestas podía figurar como agendada. El estado también se mira, porque un aula puede cerrarse sin
// haber traído ninguna.

import { formatoConteo } from "../../../../lib/formatoNumero";
import { ESTADOS_QUE_LIBERAN } from "./candidatosDeReemplazo";

type FilaDeAula = {
  respuestas_validas?: unknown;
  expected_valid?: unknown;
  operational_status?: unknown;
  application_state?: unknown;
};

/** Los del estado de aplicación (`course_status`); la agenda no los trae. */
const EN_APLICACION = new Set(["en_aplicacion", "cerrando"]);

const clave = (v: unknown) => String(v ?? "").trim().toLowerCase().replace(/\s+/g, "_");
const cuenta = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
};

export function aulaAplicada(fila: object | null | undefined): boolean {
  if (!fila) return false;
  const f = fila as FilaDeAula;
  return cuenta(f.respuestas_validas) > 0
    || ESTADOS_QUE_LIBERAN.has(clave(f.operational_status))
    || EN_APLICACION.has(clave(f.application_state));
}

/** "Aplicado", o "Aplicado, 7 de 19" mientras el aula sigue en campo con menos respuestas que las esperadas. */
export function rotuloDeAplicada(fila: object): string {
  const f = fila as FilaDeAula;
  const logradas = cuenta(f.respuestas_validas);
  const esperadas = cuenta(f.expected_valid);
  if (ESTADOS_QUE_LIBERAN.has(clave(f.operational_status)) || !esperadas || logradas >= esperadas) return "Aplicado";
  return `Aplicado, ${formatoConteo(logradas)} de ${formatoConteo(esperadas)}`;
}
