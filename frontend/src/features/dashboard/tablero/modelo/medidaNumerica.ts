/**
 * Medidas de una pregunta numérica: la media (rotulada "Promedio") y la mediana (checklist del Dashboard, R23).
 * Las dos salen del resumen numérico de Analítica en R (`dashboard_tablero_mediana.R`), con la misma base (los casos
 * válidos), el mismo mínimo de casos y el mismo estado; aquí solo se nombran y se eligen.
 */
import type { ItemDeCifra, Medida } from "./tipos";

export const MEDIDAS_NUMERICAS = ["media", "mediana"] as const;
export type MedidaNumerica = (typeof MEDIDAS_NUMERICAS)[number];

/** ¿La medida es la cifra de una pregunta numérica (media o mediana)? */
export function esMedidaNumerica(medida: string | null | undefined): medida is MedidaNumerica {
  return medida === "media" || medida === "mediana";
}

/** Opciones del selector de la cifra de una pregunta numérica, en el orden en que se ofrecen. */
export const OPCIONES_DE_MEDIDA_NUMERICA: readonly { value: MedidaNumerica; label: string }[] = [
  { value: "media", label: "Promedio" },
  { value: "mediana", label: "Mediana" },
];

/**
 * La medida elegida en el selector, validada contra la lista cerrada: un valor fuera de ella falla con su causa en
 * lugar de caer en la media.
 */
export function medidaNumericaElegida(valor: string): MedidaNumerica {
  if (esMedidaNumerica(valor)) return valor;
  throw new Error(`La cifra de una pregunta numérica es ${MEDIDAS_NUMERICAS.join(" o ")}; se recibió '${valor}'.`);
}

/** El ítem de la fila de cifras con la medida numérica elegida; uno que no es numérico vuelve igual. */
export function itemConMedidaNumerica(item: ItemDeCifra, valor: string): ItemDeCifra {
  if (!esMedidaNumerica(item.medida)) return item;
  return { ...item, medida: medidaNumericaElegida(valor), codigo: null };
}

/** La medida de un bloque de una pregunta numérica con la elegida; otra medida vuelve igual. */
export function medidaDeBloqueNumerico(actual: Medida, valor: string): Medida {
  return esMedidaNumerica(actual) ? medidaNumericaElegida(valor) : actual;
}
