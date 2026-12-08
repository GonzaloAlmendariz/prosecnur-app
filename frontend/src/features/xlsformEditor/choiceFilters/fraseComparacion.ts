// Frase del filtro "Comparación numérica" mientras se arma (hallazgo 15, 2026-12-08). Antes decía "cuya columna …
// es menor o igual que la respuesta de ….": relleno con puntos suspensivos, punto pegado y el nombre de la columna
// como jerga. Dice lo elegido con el título de la pregunta y, si falta algo, qué falta.

export function fraseComparacion({ columna, operador, pregunta }: { columna: string; operador: string; pregunta: string }): string {
  const c = columna.trim();
  const p = pregunta.trim().replace(/[.:;,]+$/, "");
  const faltan = [!c ? "el número de cada opción" : "", !p ? "la respuesta numérica" : ""].filter(Boolean);
  if (faltan.length) return `Falta elegir ${faltan.join(" y ")}.`;
  const cierre = /[?!"]$/.test(p) ? "" : ".";
  return `Muestra las opciones cuyo ${c} ${operador} la respuesta a ${p}${cierre}`;
}
