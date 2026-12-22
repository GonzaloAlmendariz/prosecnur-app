// Color del título de las láminas para todo el informe (pedido de Gonzalo, 2026-12-21): vive en `presets.base.color_titulo_slide`,
// que el PowerPoint lee para el título de cada lámina y, si la portada o la sección no tienen color propio, también para
// ellas (reporte_plan_ppt.R). Puro: leer, escribir y volver al del formato aplicado.

import { PRESET_BASE, conArg, volverAlFormato, type MapaPresets } from "../estiloInforme/modeloEstiloInforme";

export const ARG_COLOR_TITULO = "color_titulo_slide";

const esColor = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v.trim());

function delBloque(presets: MapaPresets | undefined): unknown {
  const bloque = presets?.[PRESET_BASE];
  return bloque && typeof bloque === "object" && !Array.isArray(bloque) ? (bloque as Record<string, unknown>)[ARG_COLOR_TITULO] : undefined;
}

/** El color guardado en el plan, si hay uno válido. */
export function colorTituloDelPlan(presets: MapaPresets): string | undefined {
  const v = delBloque(presets);
  return esColor(v) ? v.toUpperCase() : undefined;
}

/** El proyecto eligió un color distinto del que trae el formato aplicado (sin formato aplicado, cualquiera guardado). */
export function colorTituloPropio(presets: MapaPresets, formato: MapaPresets | undefined): boolean {
  const propio = colorTituloDelPlan(presets);
  if (!propio) return false;
  const delFormato = delBloque(formato);
  return !esColor(delFormato) || delFormato.toUpperCase() !== propio;
}

export function conColorTitulo(presets: MapaPresets, color: string): MapaPresets {
  return conArg(presets, PRESET_BASE, ARG_COLOR_TITULO, color.toUpperCase(), undefined);
}

export function sinColorTitulo(presets: MapaPresets, formato: MapaPresets | undefined): MapaPresets {
  return volverAlFormato(presets, PRESET_BASE, [ARG_COLOR_TITULO], formato);
}
