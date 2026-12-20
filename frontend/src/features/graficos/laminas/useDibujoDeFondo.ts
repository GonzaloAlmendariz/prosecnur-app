// Dibujo de las láminas en segundo plano (F6 §5.3), sin la tira de miniaturas que lo hacía visible (GI3, 19-12: la
// tira sale de Láminas). El lote sigue corriendo como antes: el lienzo, sin "Previsualizar", muestra la lámina ya
// dibujada en vez de la maqueta, y pasar a la siguiente es inmediato porque las vecinas ya están listas.

import { useMemo } from "react";
import type { EstructuraInforme } from "./modeloEstructura";
import { useMiniaturasLote } from "./miniaturas/useMiniaturasLote";

/** Orden en que el lote dibuja: la lámina activa, luego las demás de la más cercana a la más lejana (la siguiente antes
 *  que la anterior). Sólo ordena lo que se pide; las ya dibujadas no vuelven a viajar (`planPedido`). */
export function ordenDeDibujo<T extends { posicion: number }>(laminas: readonly T[], activa: number): T[] {
  return laminas
    .map((l, i) => ({ l, i, d: Math.abs(l.posicion - activa) * 2 - (l.posicion > activa ? 1 : 0) }))
    .sort((a, b) => a.d - b.d || a.i - b.i)
    .map((x) => x.l);
}

/** Sin lámina activa (informe vacío) no se pide nada. */
export function useDibujoDeFondo(estructura: EstructuraInforme, posicionActiva: number | null): void {
  const delLote = useMemo(
    () => (posicionActiva ? ordenDeDibujo(estructura.laminas, posicionActiva) : []),
    [estructura.laminas, posicionActiva],
  );
  useMiniaturasLote(delLote, posicionActiva !== null);
}
