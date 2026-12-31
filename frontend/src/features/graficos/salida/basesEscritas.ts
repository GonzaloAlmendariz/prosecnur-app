// Base escrita que no coincide con los casos del gráfico: qué láminas se comparan y qué cambia al corregir o conservar.
// La cifra la calcula el motor (graficos_base_escrita_revision.R); aquí nada se reemplaza sin que la persona lo pida.

import type { Slide } from "../../../api/graficos";
import type { BaseEscritaRevisada } from "../../../api/graficosBasesEscritas";

const base = (s: Slide): string => {
  const b = (s.payload as Record<string, unknown>)?.base;
  return typeof b === "string" ? b.trim() : "";
};

/** Sólo viajan al motor las láminas con una cifra escrita en la base. */
export function laminasConBaseEscrita(slides: readonly Slide[]): Slide[] {
  return slides.filter((s) => /\d/.test(base(s)));
}

/** Lo revisado que sigue vigente: la lámina existe y su texto es el que se comparó. */
export function basesVigentes(slides: readonly Slide[], revisadas: readonly BaseEscritaRevisada[]): BaseEscritaRevisada[] {
  const porId = new Map(slides.map((s) => [s.id, s]));
  return revisadas.filter((r) => {
    const s = porId.get(r.slideId);
    if (!s || base(s) !== r.escrita) return false;
    const meta = (s.payload as Record<string, unknown>).meta as Record<string, unknown> | undefined;
    return meta?.base_confirmada !== r.escrita;
  });
}

/** Aplica la propuesta. Vacía liga la base a los datos: la escribe el motor con los casos del gráfico. */
export function conBasesCorregidas(slides: Slide[], revisadas: readonly BaseEscritaRevisada[]): Slide[] {
  const cambios = new Map(basesVigentes(slides, revisadas).filter((r) => r.propuesta !== null).map((r) => [r.slideId, r]));
  if (!cambios.size) return slides;
  return slides.map((s) => {
    const r = cambios.get(s.id);
    if (!r) return s;
    const payload: Record<string, unknown> = { ...s.payload, base: r.propuesta };
    if (r.porGrafico) payload.meta = { ...(payload.meta as Record<string, unknown> | undefined), base_por_grafico: true };
    return { ...s, payload };
  });
}

/** Conserva el texto y lo recuerda: el aviso no vuelve mientras no cambie. */
export function conBaseConfirmada(slides: Slide[], revisada: BaseEscritaRevisada): Slide[] {
  if (!basesVigentes(slides, [revisada]).length) return slides;
  return slides.map((s) => {
    if (s.id !== revisada.slideId) return s;
    const meta = (s.payload as Record<string, unknown>).meta as Record<string, unknown> | undefined;
    return { ...s, payload: { ...s.payload, meta: { ...meta, base_confirmada: revisada.escrita } } };
  });
}
