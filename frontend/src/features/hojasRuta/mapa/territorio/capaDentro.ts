import { ciudadDeUbigeo, LIMA } from "./ciudades";

/**
 * Capa de la vista de distrito de Territorio (Z3). Es aparte de la capa de la ciudad (`CapaDistritos`): entrar a un
 * distrito abre "Calles" la primera vez, y después la que se eligió dentro, sin tocar la coropleta de la ciudad.
 */
export type CapaDentro = "calles" | "manzanas" | "viviendas" | "nse";

export const CAPAS_DENTRO: readonly [CapaDentro, string][] = [
  ["calles", "Calles"],
  ["manzanas", "Manzanas"],
  ["viviendas", "Viviendas"],
  ["nse", "NSE"],
];

/** `null` = todavía no se eligió ninguna dentro de un distrito: va "Calles". */
export const capaDentroVigente = (elegida: CapaDentro | null): CapaDentro => elegida ?? "calles";

/**
 * Por qué un distrito no muestra calles (Z5): la app trae el mapa de calles sólo de Lima y Callao (D2); dentro de
 * Lima, un distrito cuya cartografía no trae vías se dice aparte. `null` si tiene vías o si todavía cargan.
 */
export type SinCalles = "fuera-de-cobertura" | "sin-vias";

export function causaSinCalles(ubigeo: string, vias: number | null): SinCalles | null {
  if (vias === null || vias > 0) return null;
  return ciudadDeUbigeo(ubigeo) === LIMA ? "sin-vias" : "fuera-de-cobertura";
}

export const TEXTO_SIN_CALLES: Record<SinCalles, string> = {
  "fuera-de-cobertura": "La app trae el mapa de calles solo de Lima y Callao.",
  "sin-vias": "La cartografía de este distrito no trae vías.",
};
