/**
 * Material de campo › Plan del estudio: qué rindió cada envío del plan y cada ronda de Mailchimp de un público.
 * Puro y con test.
 *
 * Las cifras vienen hechas de Monitoreo › Correo (collection_campaigns_efectividad.R). Aquí solo se ordenan por
 * fecha, se rotulan igual que en la línea de tiempo (I, R1, "Ronda 1 en Mailchimp") y se calcula la escala común de
 * la barra de aporte para comparar envíos de un vistazo.
 */

import type { Efectividad, PublicoDelPlan } from "../../../api/materialPlanDelEstudio";

export type FilaDeEfectividad = {
  clave: string;
  marca: string;
  rotulo: string;
  /** AAAA-MM-DD del envío (la primera parte, si salió en grupos). */
  dia: string;
  enPlan: boolean;
  /** Campañas de Mailchimp que forman el envío (grupos, mañana y tarde); 1 si salió entero. */
  partes: number;
  cifras: Efectividad;
  /** Ancho de la barra de aporte, 0 a 100, sobre el aporte más alto del público. */
  barra: number;
};

export type EfectividadDelPublico = {
  publico: string;
  base: number | null;
  efectivas: number | null;
  filas: FilaDeEfectividad[];
  /** Respuestas atribuidas a algún envío sobre las efectivas del público. */
  atribuidas: number | null;
};

const diaDe = (iso: string) => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10) : "");

export function efectividadDelPublico(p: PublicoDelPlan): EfectividadDelPublico {
  const filas: FilaDeEfectividad[] = [];
  for (const e of p.envios) {
    if (!e.efectividad) continue;
    filas.push({
      clave: `${e.campanaId}/${e.sendId}`,
      marca: e.kind === "invitacion" ? "I" : `R${Math.max(1, e.posicion - 1)}`,
      rotulo: e.label,
      dia: diaDe(e.enviadoAt) || e.fecha,
      enPlan: true,
      partes: Math.max(1, e.grupos),
      cifras: e.efectividad,
      barra: 0,
    });
  }
  p.fueraDelPlan.forEach((r, i) => {
    if (!r.efectividad) return;
    filas.push({
      clave: `mc/${r.dia}`,
      marca: String(i + 1),
      rotulo: `Ronda ${i + 1} en Mailchimp`,
      dia: r.dia,
      enPlan: false,
      partes: Math.max(1, r.campanas),
      cifras: r.efectividad,
      barra: 0,
    });
  });
  filas.sort((a, b) => a.dia.localeCompare(b.dia) || a.marca.localeCompare(b.marca));
  const maximo = Math.max(0, ...filas.map((f) => f.cifras.aporte ?? 0));
  for (const f of filas) f.barra = maximo > 0 && f.cifras.aporte != null ? (f.cifras.aporte / maximo) * 100 : 0;
  const respuestas = filas.map((f) => f.cifras.respondieron);
  const atribuidas = respuestas.some((n) => n == null) || !filas.length ? null : respuestas.reduce<number>((a, n) => a + (n ?? 0), 0);
  return { publico: p.publico, base: p.baseAlcanzable, efectivas: p.efectivas, filas, atribuidas };
}

/** Los públicos con al menos un envío leído, en el orden del plan. */
export function efectividadDelPlan(publicos: readonly PublicoDelPlan[]): EfectividadDelPublico[] {
  return publicos.map(efectividadDelPublico).filter((p) => p.filas.length > 0);
}
