/**
 * Líneas base de los rótulos de un gráfico de dispersión, de arriba abajo.
 *
 * Cada rótulo queda junto a su punto y al menos `paso` bajo el anterior. Con
 * varios puntos al pie del gráfico, separarlos solo hacia abajo los ponía sobre
 * los números del eje: el grupo que pasa de `piso` sube.
 */
export function repartirRotulos(deseados: readonly number[], { piso, paso }: { piso: number; paso: number }): number[] {
  const lineas: number[] = [];
  deseados.forEach((deseado, i) => lineas.push(Math.max(deseado, i ? lineas[i - 1] + paso : -Infinity)));
  let tope = piso;
  let i = lineas.length - 1;
  while (i >= 0 && lineas[i] > tope) {
    lineas[i] = tope;
    tope -= paso;
    i -= 1;
  }
  return lineas;
}
