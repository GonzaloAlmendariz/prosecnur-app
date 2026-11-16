import { ROTULO_FUERA_DEL_FILTRO, ROTULO_SIN_EDAD } from "./fueraDelFiltroDeEdad";

/**
 * Z23 (ADR 0147, precisiones): con filtro de edad declarado el motor marca el caso fuera del rango como `no_elegible`
 * y la efectiva sin edad legible como `sin_edad`. Ninguno es un rechazo: donde se listan casos se dicen con su rótulo,
 * no con el genérico "No cuenta".
 */
export type EstadoPorEdad = "no_elegible" | "sin_edad";

export const ROTULO_POR_EDAD: Record<EstadoPorEdad, string> = {
  no_elegible: ROTULO_FUERA_DEL_FILTRO,
  sin_edad: ROTULO_SIN_EDAD,
};

export function estadoPorEdad(fila: { advance_status?: unknown; validation_status?: unknown }): EstadoPorEdad | null {
  for (const valor of [fila.advance_status, fila.validation_status]) {
    if (valor === "no_elegible" || valor === "sin_edad") return valor;
  }
  return null;
}
