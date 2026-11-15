// El título del hallazgo con la mesa angosta va en un renglón (X5, H1). Recortado
// por el final escondía el dato que lo distingue de los demás hallazgos de la
// misma regla: "Periodo de campo: Fecha fuera de 12.08.2026 a..." perdía la
// fecha final del rango (QA 5, H15). Aquí se separa la cola con cifras (fechas,
// rangos, límites) para que quede siempre a la vista y ceda el comienzo.

/** Conectores que pueden ir entre dos cifras de la cola: "12.08.2026 a 04.11.2026", "15 y 25". */
const CONECTORES = new Set(["a", "al", "y", "o", "-", "hasta", "entre"]);
/** Una cola más larga ya no es un dato: el título se recorta por el final como siempre. */
const LARGO_MAXIMO_DE_COLA = 28;

export type TituloPartido = { cabeza: string; cola: string | null };

const conCifra = (palabra: string) => /\d/.test(palabra);

export function partirTitulo(titulo: string): TituloPartido {
  const limpio = titulo.trim().replace(/\s+/g, " ");
  const palabras = limpio.split(" ");
  let inicio = palabras.length;
  for (let i = palabras.length - 1; i > 0; i -= 1) {
    const palabra = palabras[i] as string;
    if (conCifra(palabra)) inicio = i;
    else if (!CONECTORES.has(palabra.toLowerCase()) || inicio === palabras.length) break;
  }
  if (inicio >= palabras.length) return { cabeza: limpio, cola: null };
  const cola = palabras.slice(inicio).join(" ");
  if (cola.length > LARGO_MAXIMO_DE_COLA) return { cabeza: limpio, cola: null };
  return { cabeza: palabras.slice(0, inicio).join(" "), cola };
}
