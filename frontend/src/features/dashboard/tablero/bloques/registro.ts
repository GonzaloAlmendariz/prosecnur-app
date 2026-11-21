/**
 * Qué componente dibuja cada tipo de bloque.
 *
 * E1 dibuja Cifra y Barras (barras, múltiple y ranking). Un tipo sin componente
 * todavía se dibuja con su marco y un estado vacío que lo dice
 * (`BloqueSinVista`), para que la página conserve su geometría (C2) en el editor
 * y en el visor.
 *
 * Sin store: lo comparten la app y el visor publicado.
 */

import type { ComponentType } from "react";
import type { BloqueProps } from "../modelo/contratoVista";
import type { TipoBloque } from "../modelo/tipos";
import { Barras } from "./Barras";
import { BloqueSinVista } from "./BloqueMarco";
import { Cifra } from "./Cifra";

export const COMPONENTES: Partial<Record<TipoBloque, ComponentType<BloqueProps>>> = {
  cifra: Cifra,
  barras: Barras,
  multiple: Barras,
  ranking: Barras,
};

/** Componente del tipo; los que aún no tienen vista se dibujan con su marco y un aviso. */
export function componenteDe(tipo: TipoBloque): ComponentType<BloqueProps> {
  return COMPONENTES[tipo] ?? BloqueSinVista;
}

/** ¿El tipo ya tiene vista propia? */
export function tieneVista(tipo: TipoBloque): boolean {
  return COMPONENTES[tipo] !== undefined;
}
