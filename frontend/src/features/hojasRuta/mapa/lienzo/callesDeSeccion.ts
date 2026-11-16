import { useMemo } from "react";
import type { UtilLienzo } from "./LienzoMapa";
import { claveDeVia } from "./calles";
import type { PiezasDistrito, PiezaVia } from "./piezas";
import { rangoVisible } from "./calles";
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
  // A escala de ciudad no se dibuja ninguna vía; la leyenda las anuncia igual, así que el mapa dice por qué no se ven.
  if (!rangoVisible(3, u.camara.s) && !rangoVisible(2, u.camara.s)) {
    avisoAcercar(ctx, u);
    return [];
  }
  return dibujarRotulosCalles(ctx, u, calles.vias, calles.longitud, { arriba: 52, abajo: 78 });
}

function avisoAcercar(ctx: CanvasRenderingContext2D, u: UtilLienzo) {
  const texto = "Acerca el mapa para ver las calles";
  ctx.save();
  ctx.font = "600 12px -apple-system, system-ui, sans-serif";
  const w = ctx.measureText(texto).width + 24;
  const h = 26;
  const x = u.tamano.w / 2 - w / 2;
  const y = 60;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.globalAlpha = 0.94;
  ctx.fillStyle = u.colores.fondo;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
  ctx.strokeStyle = u.colores.suave;
  ctx.stroke();
  ctx.fillStyle = u.colores.texto;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(texto, u.tamano.w / 2, y + h / 2 + 0.5);
  ctx.restore();
}
