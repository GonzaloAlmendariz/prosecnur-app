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

export function vigiaDelDibujo(): VigiaDelDibujo {
  let vigilado: HTMLElement | null = null;
  let sucio = true;
  const mo = typeof MutationObserver === "function" ? new MutationObserver(() => (sucio = true)) : null;
  return {
    cambio(el) {
      if (!mo) return true;
      if (el !== vigilado) {
        mo.disconnect();
        mo.observe(el, { childList: true, characterData: true, subtree: true });
        vigilado = el;
        return true;
      }
      if (mo.takeRecords().length) sucio = true;
      return sucio;
    },
    limpiar() {
      mo?.takeRecords();
      sucio = false;
    },
    soltar() {
      mo?.disconnect();
      vigilado = null;
      sucio = true;
    },
  };
}
