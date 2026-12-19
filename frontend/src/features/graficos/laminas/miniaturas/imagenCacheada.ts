// La lámina real que el lote de miniaturas ya dibujó (segunda pasada de Gráficos, hallazgo 4): el visor abre en ella
// cuando está al día y deja la maqueta como respaldo. No pide nada: lee la entrada que el lote dejó en el store y la
// compara con la clave vigente de la lámina (la misma que arma `useMiniaturasLote`). Tests en imagenCacheada.test.ts.

import { useMemo } from "react";
import type { PreviewForma, Slide } from "../../../../api/graficos";
import type { EntradaMiniatura } from "./loteMiniaturas";
import { useMiniaturasLoteStore } from "./miniaturasStore";
import { claveLocal, useClaveGlobalMiniaturas } from "./useMiniaturasLote";

/**
 * La imagen completa de la lámina si el lote la dibujó con la clave vigente; null si no hay, si quedó vieja (la lámina
 * cambió después), si está pendiente o falló, si salió sin datos o si lleva un tipo retirado: en esos casos la maqueta
 * dice más que el dibujo.
 */
export function imagenVigente(entrada: EntradaMiniatura | undefined, clave: string | null): string | null {
  if (!entrada || !clave || entrada.clave !== clave) return null;
  if (entrada.estado !== "ok" || entrada.retirado) return null;
  return entrada.imagen ?? null;
}

export type EntradaVisor = {
  /** Lo que decide la vista previa del motor (presentacionPreview.ts); manda cuando hay. */
  srcPreview: string | null;
  verComoQueda: boolean;
  /** Dato obligatorio pendiente: no hay dibujo posible, queda la maqueta. */
  falta: string | null;
  cacheada: string | null;
};

/** Qué pinta la hoja: la vista previa si la hay; sin "Previsualizar", la lámina cacheada; si no, null (la maqueta). */
export function srcDelVisor(e: EntradaVisor): string | null {
  if (e.srcPreview) return e.srcPreview;
  if (e.verComoQueda || e.falta) return null;
  return e.cacheada;
}

/** La imagen cacheada y al día de una lámina, o null. */
export function useImagenCacheada(slide: Slide | null, antetituloHeredado: string | null): string | null {
  const global = useClaveGlobalMiniaturas();
  const entrada = useMiniaturasLoteStore((s) => (slide ? s.entradas[slide.id] : undefined));
  const clave = useMemo(() => (slide ? `${global}|${claveLocal(slide, antetituloHeredado)}` : null), [slide, antetituloHeredado, global]);
  return imagenVigente(entrada, clave);
}

/** ¿La miniatura de la lámina se está dibujando con su clave vigente? Lo que la maqueta dice mientras tanto (H5). */
export function dibujoEnCurso(entrada: EntradaMiniatura | undefined, clave: string | null): boolean {
  return !!entrada && !!clave && entrada.clave === clave && entrada.estado === "pendiente";
}

/** La lámina se está dibujando en el lote de miniaturas. */
export function useDibujoEnCurso(slide: Slide | null, antetituloHeredado: string | null): boolean {
  const global = useClaveGlobalMiniaturas();
  const entrada = useMiniaturasLoteStore((s) => (slide ? s.entradas[slide.id] : undefined));
  const clave = useMemo(() => (slide ? `${global}|${claveLocal(slide, antetituloHeredado)}` : null), [slide, antetituloHeredado, global]);
  return dibujoEnCurso(entrada, clave);
}

/** Las formas de la imagen cacheada vigente (las que el lote leyó del PPTX), o null si no hay imagen vigente o no vinieron. */
export function formasVigentes(entrada: EntradaMiniatura | undefined, clave: string | null): readonly PreviewForma[] | null {
  if (!imagenVigente(entrada, clave)) return null;
  return entrada?.formas && entrada.formas.length ? entrada.formas : null;
}

/** Las formas de la imagen cacheada y al día de una lámina, o null. */
export function useFormasCacheadas(slide: Slide | null, antetituloHeredado: string | null): readonly PreviewForma[] | null {
  const global = useClaveGlobalMiniaturas();
  const entrada = useMiniaturasLoteStore((s) => (slide ? s.entradas[slide.id] : undefined));
  const clave = useMemo(() => (slide ? `${global}|${claveLocal(slide, antetituloHeredado)}` : null), [slide, antetituloHeredado, global]);
  return formasVigentes(entrada, clave);
}

/**
 * Las formas de la imagen que muestra el visor: sobre la imagen de la vista previa, las suyas; sobre la del lote (sólo
 * su primera parte), las que el lote leyó del PPTX. null si la imagen que se ve no trae formas: el visor usa entonces la
 * geometría del formato.
 */
export function formasDeLaImagen(e: {
  src: string | null;
  imagenPreview: string | null;
  formasPreview: readonly PreviewForma[] | null;
  imagenLote: string | null;
  formasLote: readonly PreviewForma[] | null;
  parte: number;
}): readonly PreviewForma[] | null {
  if (!e.src) return null;
  if (e.imagenPreview && e.src === e.imagenPreview) return e.formasPreview;
  if (e.imagenLote && e.src === e.imagenLote && e.parte === 1) return e.formasLote;
  return null;
}
