/**
 * Línea de referencia dentro de la pista de una barra o de la barra fina de una
 * cifra (prototipo aprobado, `14-condicional`: "La línea marca la meta de
 * 60 %"). La posición es geometría del dibujo; el valor lo fijó el analista.
 * Decorativa: lo que marca se dice al pie del bloque.
 */

export function LineaReferencia({ izquierda }: { izquierda: number }) {
  return <span className="tb-referencia" style={{ left: `${Math.max(0, Math.min(100, izquierda)).toFixed(2)}%` }} aria-hidden="true" />;
}
