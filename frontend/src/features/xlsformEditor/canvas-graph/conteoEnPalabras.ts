// La etiqueta corta que sale al pasar el mouse por una flecha del Mapa mostraba "count-selected(P2) > 0" (Gonzalo,
// 2026-12-02: "se ve messy"). Aquí un conteo de opciones marcadas se dice en palabras, conservando la referencia corta.

const FRASE: Record<string, (n: number) => string> = {
  ">": (n) => (n === 0 ? "marcó al menos una" : `marcó más de ${n}`),
  ">=": (n) => (n <= 1 ? "marcó al menos una" : `marcó ${n} o más`),
  "=": (n) => (n === 0 ? "no marcó ninguna" : n === 1 ? "marcó una" : `marcó ${n}`),
  "<": (n) => (n <= 1 ? "no marcó ninguna" : `marcó menos de ${n}`),
  "<=": (n) => (n === 0 ? "no marcó ninguna" : n === 1 ? "marcó una o ninguna" : `marcó ${n} o menos`),
  "!=": (n) => (n === 0 ? "marcó al menos una" : `no marcó ${n}`),
};

/** Reemplaza cada `count-selected(X) <op> n` por "X: <frase>". Lo que no calza queda igual. */
export function conteoEnPalabras(texto: string): string {
  return texto.replace(/count-selected\(\s*([^()]+?)\s*\)\s*(>=|<=|!=|>|<|=)\s*(\d+)/g, (todo, ref: string, op: string, n: string) => {
    const frase = FRASE[op];
    return frase ? `${ref}: ${frase(Number(n))}` : todo;
  });
}
