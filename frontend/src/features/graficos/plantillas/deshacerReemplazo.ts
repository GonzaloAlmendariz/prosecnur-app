// Deshacer el reemplazo del informe desde Plantillas (G5, hallazgo 16 de la segunda pasada). "Reemplazar las N
// láminas" apila un paso en el historial del plan (store.ts, `dirty`); el toast que sigue lo deshace con el mismo
// `undo`. Sólo si ese paso sigue siendo el último: si el analista ya editó algo después, deshacer quitaría su edición y
// no el reemplazo, así que el toast avisa y deja el historial como está. Puro.

type ConPlan = { plan: unknown };

/** El paso a deshacer es el reemplazo: el plan de antes está en la cima del historial y el de ahora es el aplicado. */
export function reemplazoEsElUltimoPaso(
  estado: { plan: unknown; past: readonly ConPlan[] },
  planAntes: unknown,
  planAplicado: unknown,
): boolean {
  const cima = estado.past[estado.past.length - 1];
  return !!cima && cima.plan === planAntes && estado.plan === planAplicado;
}

const laminas = (n: number) => (n === 1 ? "1 lámina" : `${n.toLocaleString("en-US")} láminas`);

/** El toast tras reemplazar: qué pasó, con las cifras de antes y de ahora. */
export function avisoDeReemplazoHecho(antes: number, despues: number, plantilla: string): { mensaje: string; detalle: string } {
  return {
    mensaje: "Informe reemplazado",
    detalle: `${laminas(antes)} antes, ${laminas(despues)} con ${plantilla}.`,
  };
}
