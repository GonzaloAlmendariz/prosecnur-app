// Lo que hace FichasEscritas con lo escrito: un valor por vez, sin repetir. Si se pega una lista con comas, punto y
// coma o saltos de línea, se reparte en fichas (no se pide escribirla así, pero no se pierde).

/** Agrega lo escrito a los valores; devuelve la misma lista si no hay nada nuevo. */
export function agregarFicha(valores: readonly string[], escrito: string): string[] {
  const nuevos = escrito.split(/[,;\n]/).map((x) => x.trim()).filter((x) => x && !valores.includes(x));
  const unicos = [...new Set(nuevos)];
  return unicos.length ? [...valores, ...unicos] : (valores as string[]);
}
