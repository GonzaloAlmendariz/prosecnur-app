import { fmt } from "../rotulos";

/**
 * La duración de un formulario como la lee una persona: "4 min", "21 h 13 min".
 * La usan la ficha del caso y las casillas de la Historia, para que el mismo
 * formulario no diga "21 h 13 min" en una y "1,273 min" en la otra.
 */
export function duracionLegible(segundos: number | null | undefined): string | null {
  if (segundos == null || !Number.isFinite(segundos)) return null;
  const minutos = Math.round(Math.max(0, segundos) / 60);
  if (minutos < 60) return `${fmt(minutos)} min`;
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  return resto ? `${fmt(horas)} h ${fmt(resto)} min` : `${fmt(horas)} h`;
}
