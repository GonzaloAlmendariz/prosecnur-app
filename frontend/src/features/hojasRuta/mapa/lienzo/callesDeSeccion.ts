import { useMemo } from "react";
import type { UtilLienzo } from "./LienzoMapa";
import { claveDeVia } from "./calles";
import type { PiezasDistrito, PiezaVia } from "./piezas";
import { dibujarRotulosCalles } from "./trazoCalles";

/**
 * Capa "Calles" en las secciones con mapa de manzanas (Manzanas, Selección; Gonzalo, 2026-11-16: "¿no debería haber
 * vista de calles en Selección también?"). El lienzo ya sabe pintar las vías al frente; aquí se juntan las de los
 * distritos cargados y se rotulan igual que en la vista de distrito.
 */
export function useCallesDeSeccion(distritos: readonly PiezasDistrito[]) {
  return useMemo(() => {
    const vias: PiezaVia[] = distritos.flatMap((d) => d.vias);
    const longitud = new Map<string, number>();
    for (const v of vias) longitud.set(claveDeVia(v.nombre), (longitud.get(claveDeVia(v.nombre)) ?? 0) + v.longitudM);
    return { vias, longitud };
  }, [distritos]);
}

/** Rótulos de calles en pantalla, con la misma franja libre que la vista de distrito. */
export function dibujarCallesDeSeccion(ctx: CanvasRenderingContext2D, u: UtilLienzo, calles: { vias: readonly PiezaVia[]; longitud: ReadonlyMap<string, number> }) {
  if (!calles.vias.length) return [];
  return dibujarRotulosCalles(ctx, u, calles.vias, calles.longitud, { arriba: 52, abajo: 78 });
}
