import { ciudadDeUbigeo } from "./ciudades";

/**
 * Capa de la vista de distrito de Territorio (Z3). Es aparte de la capa de la ciudad (`CapaDistritos`): entrar a un
 * distrito abre "Calles" la primera vez, y después la que se eligió dentro, sin tocar la coropleta de la ciudad.
 */
export type CapaDentro = "calles" | "zonas" | "manzanas" | "viviendas" | "nse" | "centros";

export const CAPAS_DENTRO: readonly [CapaDentro, string][] = [
  ["calles", "Calles"],
  ["zonas", "Zonas"],
  ["manzanas", "Manzanas"],
  ["viviendas", "Viviendas"],
  ["nse", "NSE"],
  ["centros", "Centros poblados"],
];

/** `null` = todavía no se eligió ninguna dentro de un distrito: va "Calles". */
export const capaDentroVigente = (elegida: CapaDentro | null): CapaDentro => elegida ?? "calles";

/**
 * Por qué un distrito no muestra calles (Z5). Desde el 2026-11-15 la app trae el mapa de calles de Lima y Callao y de
 * las demás ciudades del atlas (checklist-panel-distrito-por-capa-2026-11-15, ítem 1): un distrito de una ciudad sin
 * vías es uno cuya cartografía no las trae; fuera de las ciudades del atlas no hay mapa de calles. `null` si tiene vías
 * o si todavía cargan.
 */
export type SinCalles = "fuera-de-cobertura" | "sin-vias";

export function causaSinCalles(ubigeo: string, vias: number | null): SinCalles | null {
  if (vias === null || vias > 0) return null;
  return ciudadDeUbigeo(ubigeo) ? "sin-vias" : "fuera-de-cobertura";
}

export const TEXTO_SIN_CALLES: Record<SinCalles, string> = {
  "fuera-de-cobertura": "La app trae el mapa de calles solo de las ciudades del atlas.",
  "sin-vias": "La cartografía de este distrito no trae vías.",
};

/** Zonas y Centros poblados pintan las manzanas como Manzanas: Zonas con el tinte de su zona, Centros con sus puntos. */
export const capaDelLienzo = (c: CapaDentro): "calles" | "manzanas" | "viviendas" | "nse" => (c === "zonas" || c === "centros" ? "manzanas" : c);
