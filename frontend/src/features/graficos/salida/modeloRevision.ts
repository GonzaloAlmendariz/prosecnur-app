// Revisión previa del informe (G14 y A8 de los referentes, revamp de Gráficos 2026-12-19): cada problema del informe
// listado por lámina, en el orden del índice, con un clic que lleva a la lámina. Junta lo que antes vivía en tres
// sitios (el número de avisos de la cabecera, la franja "Ver avisos" y el panel "Avisos del informe"). Nada de esto
// detiene la exportación: lo que no se dibuja se omite y lo demás queda como aviso. Puro, para probarse sin montar.

import type { Slide } from "../../../api/graficos";
import type { ValidationIssue } from "../usePlanValidator";
import type { ResumenLamina } from "../laminas/laminasStore";
import { laminasDeReparto } from "../multiapiladas/topeBarras";
import { avisoDentroDeLamina } from "../laminas/avisoEnLamina";
import { avisoConLaminaActual } from "../laminas/resumenInforme";
import { tituloDeLamina } from "../rotuloLamina";
import { agruparAvisos as agruparPorNumero } from "../avisosExportacion/avisosExportacionModel";
import { formatoConteo } from "../../../lib/formatoNumero";

/**
 * Qué es cada punto. `omite`: la lámina no se puede dibujar y no sale en el archivo. `colores`: respuestas sin color
 * fijo, que salen con los de la paleta. `revisar`: una advertencia del plan. `motor`: lo que el motor avisó al dibujarla.
 */
export type TipoPunto = "omite" | "colores" | "revisar" | "motor";

export type PuntoRevision = { tipo: TipoPunto; texto: string };

export type LaminaEnRevision = { id: string; posicion: number; titulo: string; puntos: PuntoRevision[] };

/** Una lámina que el motor reparte en varias porque pasa de seis barras. Es un dato, no un pendiente. */
export type LaminaRepartida = { id: string; posicion: number; titulo: string; salen: number };

export type RevisionPrevia = {
  laminas: LaminaEnRevision[];
  repartidas: LaminaRepartida[];
  /** Número y título de todas las láminas, en el orden del índice. */
  titulos: { id: string; posicion: number; titulo: string }[];
  /** Lo que no es de una lámina: cambios al abrir el plan, la matriz de equivalencias, avisos generales. */
  informe: string[];
  /** Láminas que no se dibujan: se omiten al exportar. */
  omitidas: number;
  /** Cuántas cosas hay por revisar: láminas con algún punto más los avisos del informe. */
  total: number;
};

export type EntradaRevision = {
  slides: readonly Slide[];
  issues: readonly ValidationIssue[];
  resumenes: Readonly<Record<string, ResumenLamina>>;
  /** Gráficos con respuestas sin color, por lámina (`coloresPendientes`). */
  colores: readonly { slideId: string; pregunta: string; faltan: number; lista: string }[];
  /** Avisos de la validación del motor antes de la última exportación ("Lámina 3, "Título": …"). */
  previos: readonly string[];
  plan: readonly string[];
  equivalencias: readonly string[];
  /** Códigos del validador que la revisión resume en una sola acción y no lista uno por uno. */
  resumidos?: ReadonlySet<string>;
};

const ORDEN: Record<TipoPunto, number> = { omite: 0, colores: 1, revisar: 2, motor: 3 };

export function revisionPrevia(e: EntradaRevision): RevisionPrevia {
  const posicion = new Map(e.slides.map((s, k) => [s.id, k + 1]));
  const porLamina = new Map<string, PuntoRevision[]>();
  const informe: string[] = [];
  const sumar = (slideId: string, punto: PuntoRevision) => {
    const lista = porLamina.get(slideId) ?? [];
    if (!lista.some((p) => p.tipo === punto.tipo && p.texto === punto.texto)) lista.push(punto);
    porLamina.set(slideId, lista);
  };

  for (const i of e.issues) {
    if (e.resumidos?.has(i.code)) continue;
    const texto = avisoDentroDeLamina(i.message);
    const tipo: TipoPunto = i.severity === "error" ? "omite" : "revisar";
    if (i.slideId && posicion.has(i.slideId)) sumar(i.slideId, { tipo, texto });
    else if (!informe.includes(texto)) informe.push(texto);
  }
  for (const c of e.colores) {
    if (!posicion.has(c.slideId)) continue;
    const faltan = c.faltan === 1 ? "falta 1 color" : `faltan ${formatoConteo(c.faltan)} colores`;
    sumar(c.slideId, { tipo: "colores", texto: `${c.pregunta}: ${faltan} en "${c.lista}"` });
  }
  for (const s of e.slides) {
    for (const a of e.resumenes[s.id]?.avisosTexto ?? []) {
      sumar(s.id, { tipo: "motor", texto: avisoDentroDeLamina(avisoConLaminaActual(a, posicion.get(s.id))) });
    }
  }
  // Los avisos previos nombran la lámina por número: se cruzan con el índice actual por número, que es lo único que traen.
  for (const g of agruparPorNumero(e.previos)) {
    const slide = g.lamina ? e.slides[Number(g.lamina) - 1] : undefined;
    for (const d of g.detalles) {
      if (slide) sumar(slide.id, { tipo: "revisar", texto: d });
      else if (!informe.includes(d)) informe.push(d);
    }
  }
  for (const a of [...e.plan, ...e.equivalencias]) if (!informe.includes(a)) informe.push(a);

  const titulos = e.slides.map((s, k) => ({ id: s.id, posicion: k + 1, titulo: tituloDeLamina(s.payload) || "Sin título" }));
  const laminas = e.slides.flatMap((s, k) => {
    const puntos = porLamina.get(s.id);
    if (!puntos?.length) return [];
    return [{ ...titulos[k], puntos: [...puntos].sort((a, b) => ORDEN[a.tipo] - ORDEN[b.tipo]) }];
  });
  // Con la vista previa manda lo que el motor dibujó; sin ella, la cuenta de barras.
  const repartidas = e.slides.flatMap((s, k) => {
    const salen = e.resumenes[s.id]?.partes ?? laminasDeReparto(s.payload);
    return salen > 1 ? [{ ...titulos[k], salen }] : [];
  });
  const omitidas = laminas.filter((l) => l.puntos.some((p) => p.tipo === "omite")).length;
  return { laminas, repartidas, titulos, informe, omitidas, total: laminas.length + informe.length };
}

/** La cifra de la cabecera: "3 por revisar" o, sin nada, "Sin pendientes". */
export function rotuloRevision(total: number): string {
  return total === 0 ? "Sin pendientes" : `${formatoConteo(total)} por revisar`;
}

export const ROTULO_TIPO: Readonly<Record<TipoPunto, string>> = {
  omite: "No se dibuja",
  colores: "Colores sin fijar",
  revisar: "Por revisar",
  motor: "Al dibujarla",
};
