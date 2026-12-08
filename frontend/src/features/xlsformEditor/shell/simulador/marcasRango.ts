// Marcas bajo el deslizador de un `range` en "Probar formulario" (2026-12-08): con pocos valores posibles (0 a 10,
// 1 a 5) se rotula cada uno bajo su posición, como la escala impresa; con muchos, solo el inicio, el medio y el fin.

export type MarcaRango = { valor: number; posicion: number };

const MAX_MARCAS = 11;

function redondear(n: number): number {
  return Math.round(n * 1e6) / 1e6;
}

/** Valores rotulados y su posición (0 a 1) sobre el riel. */
export function marcasRango(start: number, end: number, step: number): MarcaRango[] {
  if (!(end > start) || !(step > 0)) return [{ valor: start, posicion: 0 }];
  const pasos = Math.floor(redondear((end - start) / step));
  const ultimo = redondear(start + pasos * step);
  // La posición es la del deslizador nativo, que reparte el riel entre start y end aunque el paso no llegue a end.
  const span = end - start;
  if (pasos + 1 <= MAX_MARCAS) {
    return Array.from({ length: pasos + 1 }, (_, i) => {
      const valor = redondear(start + i * step);
      return { valor, posicion: (valor - start) / span };
    });
  }
  const medio = redondear(start + Math.round(pasos / 2) * step);
  return [start, medio, ultimo].map((valor) => ({ valor, posicion: (valor - start) / span }));
}

/** Porción del riel que queda a la izquierda del valor (0 a 1), para pintar el tramo recorrido. */
export function avanceRango(valor: number, start: number, end: number): number {
  if (!(end > start) || !Number.isFinite(valor)) return 0;
  return Math.min(1, Math.max(0, (valor - start) / (end - start)));
}
