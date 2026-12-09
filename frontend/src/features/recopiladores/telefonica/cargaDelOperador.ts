// La carga de un operador dicha en palabras: el número solo ("Carga 2") no dice que es la proporción de casos que
// recibe dentro de su cuota frente a un operador de carga 1.

const decimal = (n: number) => n.toLocaleString("es-PE", { maximumFractionDigits: 1 });

/** "Carga normal", "Carga doble", "Media carga" o "Carga 1.5 veces la normal". */
export function rotuloDeCarga(carga: number): string {
  if (!Number.isFinite(carga) || carga <= 0) return "Sin carga";
  if (carga === 1) return "Carga normal";
  if (carga === 2) return "Carga doble";
  if (carga === 0.5) return "Media carga";
  return `Carga ${decimal(carga)} veces la normal`;
}

/** La parte de los casos que lleva el operador, en porcentaje entero ("18 %"); vacío sin total. */
export function parteDelTotal(casos: number, total: number): { pct: number; texto: string } | null {
  if (!total || total <= 0) return null;
  const pct = Math.round((casos / total) * 100);
  return { pct, texto: `${pct} % de los casos` };
}
