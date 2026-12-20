// Exportar sin bloquear (G14, revamp de Gráficos aprobado el 2026-12-19): una lámina que no se puede dibujar se omite y
// la exportación sigue; al terminar, Salida dice qué se omitió y por qué. Antes, un error del validador o un color sin
// fijar apagaban "Exportar" y el analista no recibía nada. Puro: GraficosPage arma el plan que sale y la lista de
// omitidas; Salida y la cabecera las leen del store de avisos.

import type { PlanJson, Slide } from "../../../api/graficos";
import type { ValidationIssue } from "../usePlanValidator";
import { tituloDeLamina } from "../rotuloLamina";
import { avisoDentroDeLamina } from "../laminas/avisoEnLamina";

export type LaminaOmitida = {
  id: string;
  /** Posición en el informe completo (la que ve el analista en el índice), no en el archivo que salió. */
  posicion: number;
  titulo: string;
  motivo: string;
};

function titulo(slide: Slide): string {
  return tituloDeLamina(slide.payload) || "Sin título";
}

function motivoLlano(texto: string): string {
  const limpio = avisoDentroDeLamina(texto).trim();
  return limpio ? limpio.charAt(0).toLocaleUpperCase("es") + limpio.slice(1) : "No se puede dibujar como está configurada";
}

/** Las láminas con un error del validador del plan: son las que el motor no puede dibujar. Una por lámina, en orden. */
export function omitidasPorValidador(slides: readonly Slide[], issues: readonly ValidationIssue[]): LaminaOmitida[] {
  const motivos = new Map<string, string[]>();
  for (const i of issues) {
    if (i.severity !== "error" || !i.slideId) continue;
    const lista = motivos.get(i.slideId) ?? [];
    const m = motivoLlano(i.message);
    if (!lista.includes(m)) lista.push(m);
    motivos.set(i.slideId, lista);
  }
  return slides.flatMap((s, k) => {
    const m = motivos.get(s.id);
    return m ? [{ id: s.id, posicion: k + 1, titulo: titulo(s), motivo: m.join(". ") }] : [];
  });
}

/** La omitida que corresponde a una lámina que hizo fallar al motor, o `null` si la lámina ya no está en el informe. */
export function omitidaPorFallo(slides: readonly Slide[], slideId: string, motivo: string): LaminaOmitida | null {
  const k = slides.findIndex((s) => s.id === slideId);
  if (k < 0) return null;
  return { id: slideId, posicion: k + 1, titulo: titulo(slides[k]), motivo: motivoLlano(motivo) };
}

/** El plan que se manda al motor: el mismo, sin las láminas omitidas. Conserva todo lo demás de la raíz del plan. */
export function planSinOmitidas(plan: PlanJson, omitidas: readonly Pick<LaminaOmitida, "id">[]): PlanJson {
  if (!omitidas.length) return plan;
  const fuera = new Set(omitidas.map((o) => o.id));
  return { ...plan, slides: plan.slides.filter((s) => !fuera.has(s.id)) };
}

/** "1 lámina se omite" o "3 láminas se omiten"; vacío sin omitidas. */
export function textoOmitidas(n: number, tiempo: "se-omite" | "se-omitio"): string {
  if (n <= 0) return "";
  if (tiempo === "se-omite") return n === 1 ? "1 lámina no se dibuja y se omite" : `${n} láminas no se dibujan y se omiten`;
  return n === 1 ? "Se omitió 1 lámina" : `Se omitieron ${n} láminas`;
}

/**
 * Los avisos del motor nombran la lámina por su número en el archivo que salió ("Lámina 4, "Sexo": …"). Con láminas
 * omitidas ese número no es el del índice: se reescribe con la posición en el informe completo.
 */
export function renumerarAvisos(avisos: readonly string[], exportado: readonly Pick<Slide, "id">[], completo: readonly Pick<Slide, "id">[]): string[] {
  if (exportado.length === completo.length) return [...avisos];
  const posicion = new Map(completo.map((s, k) => [s.id, k + 1]));
  return avisos.map((a) => a.replace(/^Lámina\s+(\d+)/, (m, n: string) => {
    const id = exportado[Number(n) - 1]?.id;
    const real = id ? posicion.get(id) : undefined;
    return real ? `Lámina ${real}` : m;
  }));
}
