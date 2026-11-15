// C-15: la condición que comparten las secciones con nombre ("Si consent es
// Sí") se dice una vez sobre la lista y las filas que la comparten no la
// repiten. Si la comparten todas: "Las 7 secciones aparecen si consent es Sí".
// Si la comparte más de la mitad: "6 de 7 secciones aparecen si consent es
// Sí", y la sección que difiere conserva su línea ("Siempre"). Si no hay
// mayoría, cada fila dice la suya.

export type CondicionComun = { texto: string; condicion: string };

function concordar(n: number): string {
  return n === 1 ? "sección aparece" : "secciones aparecen";
}

/** Lo que la lista dice una vez arriba y la condición que se omite en las filas; `null` sin mayoría. */
export function condicionComun(apariciones: readonly (string | null)[]): CondicionComun | null {
  const total = apariciones.length;
  if (total < 2) return null;
  const cuentas = new Map<string, number>();
  for (const a of apariciones) if (a && a.startsWith("Si ")) cuentas.set(a, (cuentas.get(a) ?? 0) + 1);
  let condicion: string | null = null;
  let n = 0;
  for (const [c, k] of cuentas) if (k > n) { condicion = c; n = k; }
  if (!condicion || n < 2 || n * 2 <= total) return null;
  const resto = condicion.slice(3);
  const texto = n === total ? `Las ${total} ${concordar(total)} si ${resto}` : `${n} de ${total} ${concordar(n)} si ${resto}`;
  return { texto, condicion };
}
