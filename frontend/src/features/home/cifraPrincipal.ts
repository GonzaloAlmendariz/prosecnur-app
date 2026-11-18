import { cifraRepiteInsignia, type ModuleCardView } from "./moduleCardModel";

/** Qué cifra de la tarjeta es la principal: el valor de la vista de cifra, el avance o las fases hechas. */
export type CampoDeCifra = "valor" | "avance" | "fases";

/**
 * La cifra principal de una tarjeta tal como se lee ("1,283", "62 %", "3/5"), o null si la tarjeta no la muestra
 * (la vista que repite la insignia "No aplica" deja solo la causa). Es lo que el Home compara al volver para saber
 * si la tarjeta cambió mientras se trabajaba.
 */
export function cifraPrincipal(view: ModuleCardView): { campo: CampoDeCifra; texto: string } | null {
  if (view.viz.kind === "phases") return { campo: "fases", texto: `${view.viz.done}/${view.viz.total}` };
  if (view.viz.kind === "progress") return { campo: "avance", texto: view.viz.display };
  if (cifraRepiteInsignia(view)) return null;
  return { campo: "valor", texto: view.viz.value };
}

/**
 * Separa "3/5" en la cifra que cuenta (3) y lo que queda quieto ("/5"). La cifra que cuenta del kit no cuenta un
 * texto con barra porque lo lee como fecha; la tarjeta cuenta solo las hechas. Null si el texto no tiene esa forma.
 */
export function partirFraccion(texto: string): { hechas: number; resto: string } | null {
  const m = /^(\d+)(\/\d+)$/.exec(texto);
  if (!m) return null;
  return { hechas: Number(m[1]), resto: m[2] };
}

/** La clave con que la sesión recuerda la cifra de una tarjeta: `home:<proyecto>:<módulo>:<campo>`. */
export function claveDeCifra(proyecto: string, modulo: string, campo: CampoDeCifra): string {
  return `home:${proyecto}:${modulo}:${campo}`;
}
