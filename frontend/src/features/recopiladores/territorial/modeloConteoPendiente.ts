// Los textos de las hojas de conteo pendientes y la comparación del corte con el día de hoy.

import type { ConteoPendiente } from "../../../api/materialTerritorialPendientes";
import { fechaConHora } from "../../../lib/formatoFecha";
import { formatoConteo } from "../../../lib/formatoNumero";

const ZONA = "America/Lima";
const dia = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(d);

/** El corte es de un día anterior: puede faltar trabajo de campo. */
export function corteAnterior(corte: string, hoy: Date = new Date()): boolean {
  const d = new Date(corte);
  return !Number.isNaN(d.getTime()) && dia(d) < dia(hoy);
}

export const rotuloDePendientes = (a: ConteoPendiente) => `Pendientes (${formatoConteo(a.pendientes.length)})`;

export function notaDelCorte(a: ConteoPendiente, hoy: Date = new Date()): string {
  const cuando = fechaConHora(a.corte, hoy);
  if (!a.pendientes.length) return `Todas las cuotas están completas en el corte de Monitoreo del ${cuando}.`;
  const falta = `${a.falta === 1 ? "Falta 1 entrevista" : `Faltan ${formatoConteo(a.falta)} entrevistas`} en el corte de Monitoreo del ${cuando}.`;
  return corteAnterior(a.corte, hoy)
    ? `${falta} El trabajo de campo posterior no está descontado: actualiza Monitoreo antes de imprimir.`
    : falta;
}

/** El botón de todas cuando al lado está el de pendientes. */
export function rotuloDeTodas(u: { fichas: readonly unknown[]; unidades_cuota: readonly unknown[]; zonas: readonly unknown[] }): string {
  return `Todas (${formatoConteo(u.fichas.length || u.unidades_cuota.length || u.zonas.length)})`;
}
