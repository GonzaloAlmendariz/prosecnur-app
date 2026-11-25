/**
 * Rótulos de fila recortados que quedan iguales. Dos enunciados distintos ("Las personas refugiadas suelen huir de su
 * país…" y "Las personas refugiadas pueden hacer una…") pueden coincidir al cortarlos por el final cuando la caja es
 * angosta. Aquí se busca, para las filas que coinciden, un recorte por el medio: las primeras palabras, los puntos y
 * las últimas, las menos que las distingan.
 *
 * Archivo puro: sin React ni DOM. Quien lo usa le dice si un texto cabe.
 */


const PUNTOS = "…";

/** El mayor `k` de 1 a `maximo` para el que `cabe(k)` (monótona); 1 si ninguno cabe. */
function mayorQue(maximo: number, cabe: (k: number) => boolean): number {
  let lo = 1;
  let hi = Math.max(1, maximo);
  while (lo < hi) {
    const medio = Math.ceil((lo + hi) / 2);
    if (cabe(medio)) lo = medio;
    else hi = medio - 1;
  }
  return lo;
}

const palabrasDe = (texto: string): string[] => texto.trim().split(/\s+/).filter(Boolean);

/** Las primeras `inicio` palabras, los puntos y las últimas `fin`. */
export function recortePorElMedio(palabras: readonly string[], inicio: number, fin: number): string {
  const cabeza = palabras.slice(0, inicio).join(" ").replace(/[\s,;:.(¿¡-]+$/, "");
  const cola = palabras.slice(palabras.length - fin).join(" ");
  return `${cabeza}${PUNTOS} ${cola}`;
}

/** Posiciones cuyo texto puesto coincide con el de otra fila de enunciado distinto. */
export function filasQueCoinciden(enteros: readonly string[], puestos: readonly string[]): number[] {
  const clave = (t: string) => t.trim().toLocaleLowerCase("es");
  return puestos.flatMap((p, i) =>
    puestos.some((q, j) => j !== i && clave(q) === clave(p) && clave(enteros[j]) !== clave(enteros[i])) ? [i] : [],
  );
}

/**
 * Textos nuevos para las filas que coinciden (el resto queda igual). `cabe(i, texto)`: ¿el texto cabe en la caja de
 * la fila `i`? Sin recorte que las distinga, la fila conserva el suyo.
 */
export function recortesDistintos(
  enteros: readonly string[],
  puestos: readonly string[],
  cabe: (i: number, texto: string) => boolean,
): string[] {
  const salida = [...puestos];
  const coinciden = filasQueCoinciden(enteros, puestos);
  if (!coinciden.length) return salida;
  const palabras = enteros.map(palabrasDe);
  const largo = Math.max(...coinciden.map((i) => palabras[i].length));
  for (let fin = 1; fin < largo; fin += 1) {
    const candidatos = new Map<number, string>();
    for (const i of coinciden) {
      const p = palabras[i];
      if (fin >= p.length - 1) {
        candidatos.set(i, enteros[i].trim());
        continue;
      }
      const total = p.length - fin;
      // Con una sola palabra al inicio no cabe: se deja ese recorte y la hoja lo corta donde termina la caja.
      const inicio = cabe(i, recortePorElMedio(p, 1, fin)) ? mayorQue(total - 1, (k) => cabe(i, recortePorElMedio(p, k, fin))) : 1;
      candidatos.set(i, recortePorElMedio(p, inicio, fin));
    }
    // Dos filas con el mismo enunciado (la tabla partida en dos bloques repite sus filas) pueden quedar iguales: solo
    // se distinguen las de enunciado distinto.
    const deCadaTexto = new Map<string, string>();
    const distintos = coinciden.every((i) => {
      const t = (candidatos.get(i) ?? "").toLocaleLowerCase("es");
      const entero = enteros[i].trim().toLocaleLowerCase("es");
      const otro = deCadaTexto.get(t);
      deCadaTexto.set(t, entero);
      return otro === undefined || otro === entero;
    });
    if (distintos) {
      for (const i of coinciden) salida[i] = candidatos.get(i) ?? puestos[i];
      return salida;
    }
  }
  return salida;
}
