// useImpresion: la mecánica común de los impresos de Material de campo (A4, `impreso.css`). Mientras está montado,
// `body.rec-imprimiendo` deja visible solo el portal `.rec-impresion` al imprimir; cuando `listo` se cumple abre el
// diálogo del sistema (que también guarda como PDF) y, al cerrarlo, avisa con `alTerminar`.

import { useEffect } from "react";

/** Espera a que el portal se pinte antes de abrir el diálogo. */
export const ESPERA_ANTES_DE_IMPRIMIR_MS = 300;

export function useImpresion(alTerminar: () => void, listo = true, imprimir?: () => void): void {
  useEffect(() => {
    document.body.classList.add("rec-imprimiendo");
    const fin = () => alTerminar();
    window.addEventListener("afterprint", fin);
    return () => {
      document.body.classList.remove("rec-imprimiendo");
      window.removeEventListener("afterprint", fin);
    };
  }, [alTerminar]);

  useEffect(() => {
    if (!listo) return undefined;
    const t = window.setTimeout(() => (imprimir ?? (() => window.print()))(), ESPERA_ANTES_DE_IMPRIMIR_MS);
    return () => window.clearTimeout(t);
  }, [imprimir, listo]);
}
