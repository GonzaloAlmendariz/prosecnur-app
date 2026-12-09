/**
 * ¿Cambió lo dibujado de la escena desde el último ajuste? Cada pintura del escenario volvía a ajustar la escena entera
 * aunque no hubiera cambiado nada (en Presentar, unas quince pinturas por paso de escena, con un ajuste de 100 a 300 ms
 * cada una: la sala se sentía lenta). Un vigía de mutaciones anota si React tocó los nodos o los textos de la escena; el
 * ajuste, que también corta y repone rótulos, descarta lo que él mismo movió.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

export interface VigiaDelDibujo {
  /** ¿Hubo cambios en el dibujo desde la última `limpiar`? Un elemento distinto del vigilado cuenta como cambio. */
  cambio(el: HTMLElement): boolean;
  /** Descarta lo anotado hasta aquí (se llama justo después de ajustar). */
  limpiar(): void;
  /** Deja de vigilar. */
  soltar(): void;
}

/**
 * ¿Los avisos cambian algo? Un nodo o un texto que entra o sale, sí. Un texto que se escribió y quedó como estaba, no:
 * cortar y reponer rótulos (el ajuste, el corte por palabra de los bloques) escribe el mismo texto varias veces, y cada
 * escritura volvía a ajustar la escena entera en la pintura siguiente (hasta cuatro ajustes de más por paso de escena).
 */
export function cambianElDibujo(avisos: readonly MutationRecord[]): boolean {
  const primero = new Map<Node, string | null>();
  for (const a of avisos) {
    if (a.type !== "characterData") return true;
    if (!primero.has(a.target)) primero.set(a.target, a.oldValue);
  }
  for (const [nodo, antes] of primero) if (nodo.nodeValue !== antes) return true;
  return false;
}

export function vigiaDelDibujo(): VigiaDelDibujo {
  let vigilado: HTMLElement | null = null;
  let sucio = true;
  let avisos: MutationRecord[] = [];
  const mo = typeof MutationObserver === "function" ? new MutationObserver((r) => avisos.push(...r)) : null;
  return {
    cambio(el) {
      if (!mo) return true;
      if (el !== vigilado) {
        mo.disconnect();
        mo.observe(el, { childList: true, characterData: true, characterDataOldValue: true, subtree: true });
        vigilado = el;
        avisos = [];
        return true;
      }
      avisos.push(...mo.takeRecords());
      if (avisos.length && cambianElDibujo(avisos)) sucio = true;
      avisos = [];
      return sucio;
    },
    limpiar() {
      mo?.takeRecords();
      avisos = [];
      sucio = false;
    },
    soltar() {
      mo?.disconnect();
      vigilado = null;
      avisos = [];
      sucio = true;
    },
  };
}
