/**
 * Plano de una página para el mapa del tablero (diseño, "Movimiento": "Una miniatura de la página que marca qué
 * bloques están en escena. Se muestra a pedido"; prototipo aprobado, `escenario.js`, `R.plano`): un rectángulo por
 * bloque en su lugar de la rejilla de 12 columnas, con los de la escena encendidos y el principal lleno.
 *
 * Archivo puro: lo comparten la app y el visor publicado. Lo prueba `plano.test.ts`.
 */

import type { Pagina } from "../modelo/tipos";

/** Alto de una fila de la rejilla respecto del ancho de una columna (las filas del tablero son más bajas que anchas). */
export const PROPORCION_DE_FILA = 0.55;

export type CeldaDelPlano = {
  id: string;
  /** Caja en porcentajes del plano. */
  x: number;
  y: number;
  w: number;
  h: number;
  encendido: boolean;
  principal: boolean;
};

export type Plano = { celdas: CeldaDelPlano[]; /** Ancho sobre alto. */ proporcion: number };

export function planoDePagina(pagina: Pick<Pagina, "bloques">, enEscena: ReadonlySet<string>, principal: string | null): Plano {
  const filas = Math.max(1, ...pagina.bloques.map((b) => b.posicion.fila + b.posicion.alto));
  const alto = filas * PROPORCION_DE_FILA;
  const pc = (v: number, de: number) => Math.round((v / de) * 100000) / 1000;
  return {
    proporcion: 12 / alto,
    celdas: pagina.bloques.map((b) => ({
      id: b.id,
      x: pc(b.posicion.col, 12),
      y: pc(b.posicion.fila * PROPORCION_DE_FILA, alto),
      w: pc(b.posicion.ancho, 12),
      h: pc(b.posicion.alto * PROPORCION_DE_FILA, alto),
      encendido: enEscena.has(b.id),
      principal: b.id === principal,
    })),
  };
}
