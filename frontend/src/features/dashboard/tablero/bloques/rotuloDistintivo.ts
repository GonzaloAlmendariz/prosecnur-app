/**
 * Rótulos cortos de varias bases para una línea de pie: se quitan las palabras que todas comparten al inicio y al
 * final y queda lo que las distingue ("Medición del año 2021 en todas las sedes" y "Medición del año 2022 en todas
 * las sedes" quedan en "2021" y "2022"). Si al quitar alguna quedaría vacía, o hay una sola, van enteras. También van
 * enteras si lo que queda empieza en minúscula: es un trozo de frase y no un nombre ("Estudiantes de pregrado" y
 * "Estudiantes de posgrado" quedaban en "pregrado" y "posgrado", y el pie no se parecía al de la tarjeta vecina).
 *
 * Archivo puro: sin React.
 */
export function rotulosDistintivos(rotulos: readonly string[]): string[] {
  if (rotulos.length < 2) return [...rotulos];
  const palabras = rotulos.map((r) => r.trim().split(/\s+/).filter(Boolean));
  const menor = Math.min(...palabras.map((p) => p.length));
  const igual = (k: (p: string[]) => string) => palabras.every((p) => k(p).toLocaleLowerCase("es") === k(palabras[0]).toLocaleLowerCase("es"));
  let inicio = 0;
  while (inicio < menor && igual((p) => p[inicio])) inicio += 1;
  let fin = 0;
  while (fin < menor - inicio && igual((p) => p[p.length - 1 - fin])) fin += 1;
  const cortos = palabras.map((p) => p.slice(inicio, p.length - fin).join(" "));
  const esTrozo = (c: string) => /^\p{Ll}/u.test(c);
  if (cortos.some((c) => !c || esTrozo(c)) || new Set(cortos).size < cortos.length) return rotulos.map((r) => r.trim());
  return cortos;
}
