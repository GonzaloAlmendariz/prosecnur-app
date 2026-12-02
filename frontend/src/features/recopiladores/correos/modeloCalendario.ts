// Modelo puro del calendario académico del cronograma: validar la lista antes de guardar y ubicar cada día
// de la grilla dentro de un evento. Las fechas son AAAA-MM-DD, así que comparan como texto.

import type { EventoDelCalendario } from "../../../api/materialCorreoCronograma";

export const LARGO_MAXIMO_DE_NOMBRE = 80;

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export function eventoNuevo(): EventoDelCalendario {
  return { id: `nuevo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, nombre: "", desde: "", hasta: "" };
}

/** El problema de un evento en una frase, o `null` si se puede guardar. */
export function problemaDelEvento(e: EventoDelCalendario): string | null {
  if (!e.nombre.trim()) return "Falta el nombre";
  if (e.nombre.trim().length > LARGO_MAXIMO_DE_NOMBRE) return `El nombre pasa de ${LARGO_MAXIMO_DE_NOMBRE} caracteres`;
  if (!FECHA.test(e.desde)) return "Falta la fecha de inicio";
  if (!FECHA.test(e.hasta)) return "Falta la fecha de fin";
  if (e.hasta < e.desde) return "El fin es anterior al inicio";
  return null;
}

export function puedeGuardar(eventos: readonly EventoDelCalendario[]): boolean {
  return eventos.every((e) => problemaDelEvento(e) === null);
}

/** Las fechas de la grilla que caen dentro de algún evento. */
export function fechasConEvento(fechas: readonly string[], eventos: readonly EventoDelCalendario[]): Set<string> {
  const dentro = new Set<string>();
  for (const f of fechas) {
    if (eventos.some((e) => FECHA.test(e.desde) && FECHA.test(e.hasta) && f >= e.desde && f <= e.hasta)) dentro.add(f);
  }
  return dentro;
}

/** Nombre del evento (o de varios) que cubre una fecha, para el título de la celda. */
export function nombresEnFecha(fecha: string, eventos: readonly EventoDelCalendario[]): string {
  return eventos.filter((e) => fecha >= e.desde && fecha <= e.hasta).map((e) => e.nombre).join(", ");
}
