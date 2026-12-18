/**
 * Créditos de la portada de un recorrido ("Elaborado por", "Por encargo de"), con la misma cascada que dibuja la
 * portada y que el armado muestra como texto de ayuda en sus campos:
 *
 * 1. lo que diga el recorrido;
 * 2. si el recorrido no trae la clave, lo que diga la identidad del tablero;
 * 3. si tampoco la trae, "PULSO PUCP" para "Elaborado por" y el cliente de la Ficha del estudio para "Por encargo de".
 *
 * Un "" guardado en cualquier nivel oculta el crédito a propósito y corta la cascada. Módulo puro: lo usa también el
 * visor publicado.
 */

import type { Recorrido, Tablero } from "./tipos";

/** "Elaborado por" cuando nadie dice otro: el de la portada del Word del motor. */
export const ELABORADO_POR_DE_PARTIDA = "PULSO PUCP";

export type CreditosDeLaPortada = { elaborado_por: string; por_encargo_de: string };

type ConCreditos = { elaborado_por?: unknown; por_encargo_de?: unknown };

function declarado(fuente: ConCreditos | undefined, clave: keyof ConCreditos): string | undefined {
  const v = fuente?.[clave];
  return typeof v === "string" ? v.trim() : undefined;
}

/** Créditos que muestra la portada; "" quiere decir que ese crédito no se muestra. */
export function creditosDeLaPortada(
  recorrido: Pick<Recorrido, "elaborado_por" | "por_encargo_de">,
  tablero?: Pick<Tablero, "identidad">,
  clienteDeLaFicha = "",
): CreditosDeLaPortada {
  const identidad = tablero?.identidad as ConCreditos | undefined;
  return {
    elaborado_por: declarado(recorrido, "elaborado_por") ?? declarado(identidad, "elaborado_por") ?? ELABORADO_POR_DE_PARTIDA,
    por_encargo_de: declarado(recorrido, "por_encargo_de") ?? declarado(identidad, "por_encargo_de") ?? clienteDeLaFicha.trim(),
  };
}

/** Créditos que el recorrido heredaría si no trajera los suyos: el texto de ayuda de los campos del armado. */
export function creditosHeredados(tablero?: Pick<Tablero, "identidad">, clienteDeLaFicha = ""): CreditosDeLaPortada {
  return creditosDeLaPortada({}, tablero, clienteDeLaFicha);
}
