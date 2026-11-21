/**
 * Marca del total del estudio dentro de la pista de una barra, con un filtro
 * activo y `comparar_total` (contrato E3: `valor_total` de cada celda). Solo se
 * dibuja si R publicó el total de esa opción; la diferencia la escribe la fila
 * con lo que R calculó, y el pie dice qué es la marca.
 */

export function MarcaTotal({ izquierda }: { izquierda: number }) {
  return <span className="tb-marca-total" style={{ left: `${Math.max(0, Math.min(100, izquierda)).toFixed(2)}%` }} aria-hidden="true" />;
}

/** ¿El resultado se compara con el total? Pedido, con algún filtro y con alguna celda que traiga el total. */
export function comparaConTotal(pedido: boolean, corte: readonly unknown[]): boolean {
  return pedido && corte.length > 0;
}
