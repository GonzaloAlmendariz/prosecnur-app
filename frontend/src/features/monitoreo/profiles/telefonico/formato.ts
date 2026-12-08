// Formateadores y normalizadores del perfil, extraídos del page-file
// congelado (TelefonicoMonitoreoPage.tsx) en la ola 2 del plan de performance.
// Copia por perfil deliberada: telefónico es un fork vivo de acreditación
// y cada gemelo conserva la suya para que el diff siga siendo legible.

import { corteCorto } from "../../core/barraComun";

export function fmt(value: unknown, fallback = "0") {
  if (value == null || value === "") return fallback;
  const n = Number(value);
  if (Number.isFinite(n)) return new Intl.NumberFormat("es-PE").format(n);
  return String(value);
}

export function formatMetric(value: number | null | undefined) {
  return fmt(value ?? 0);
}

export function countText(count: number, singular: string, plural = `${singular}s`) {
  return `${fmt(count)} ${count === 1 ? singular : plural}`;
}

/**
 * «16/11/26 18:30»: la misma forma y la misma hora de Lima que el Corte de la
 * barra del modo (`corteCorto`). Antes salía del locale del equipo («16/11/26,
 * 6:30 p. m.»), y la barra, el carril y las fuentes daban la misma lectura en
 * dos formatos y, fuera de Lima, con dos horas distintas.
 */
export function formatDate(value: string) {
  const dateOnly = String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnly) return `${dateOnly[3]}/${dateOnly[2]}/${dateOnly[1].slice(-2)}`;
  return corteCorto(value) || value;
}

export function normalizeSourceMatch(value: unknown) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
