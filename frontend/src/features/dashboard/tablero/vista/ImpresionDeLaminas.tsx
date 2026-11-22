/**
 * Copia para imprimir o guardar como PDF (prototipo aprobado, `recorridos.js`,
 * `R.prepararImpresion`; capturas `22-v14-rec2-impresion`,
 * `22-v18-rec2-x1-imprimir-acnur_acg`; hallazgo X1): todas las láminas del recorrido, una
 * por página de 1280 x 720, sin la interfaz. Se imprime con el diálogo del sistema, que
 * también guarda como PDF; no depende de descargas.
 *
 * Quien monta dibuja cada lámina (`dibujar`) sin movimiento (una cifra a medio contar no se
 * imprime) y avisa cuándo todas tienen sus cifras (`lista`); recién entonces se abre el
 * diálogo, después de que los mapas terminan de dibujarse y las láminas se ajustan a sus
 * cajas (la lista de áreas nunca queda sobre el pie, X1).
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ajustarLamina } from "./Lamina";
import "./impresion.css";

/** Espera tras tener las cifras: los mapas terminan de dibujarse después de montar (X1). */
export const ESPERA_ANTES_DE_IMPRIMIR_MS = 450;

export type ImpresionDeLaminasProps = {
  total: number;
  /** La lámina `indice`, sin movimiento. */
  dibujar: (indice: number) => ReactNode;
  /** Todas las láminas tienen sus cifras. */
  lista: boolean;
  /** Se cerró el diálogo de impresión (o se canceló). */
  alTerminar: () => void;
  /** Abre el diálogo del sistema; por defecto `window.print`. */
  imprimir?: () => void;
};

export function ImpresionDeLaminas({ total, dibujar, lista, alTerminar, imprimir }: ImpresionDeLaminasProps) {
  useEffect(() => {
    document.body.classList.add("tb-imprimiendo");
    const fin = () => alTerminar();
    window.addEventListener("afterprint", fin);
    return () => {
      document.body.classList.remove("tb-imprimiendo");
      window.removeEventListener("afterprint", fin);
    };
  }, [alTerminar]);

  useEffect(() => {
    if (!lista) return undefined;
    const t = window.setTimeout(() => {
      // Se mide otra vez el contenido real antes de imprimir.
      document.querySelectorAll<HTMLElement>(".tb-impresion .tb-lam").forEach((lam) => ajustarLamina(lam));
      const raiz = document.querySelector(".tb-impresion");
      raiz?.setAttribute("data-lista", "");
      (imprimir ?? (() => window.print()))();
    }, ESPERA_ANTES_DE_IMPRIMIR_MS);
    return () => window.clearTimeout(t);
  }, [lista, imprimir]);

  return createPortal(
    <div className="tb-impresion" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <div key={i} className="tb-impresion-pagina">
          {dibujar(i)}
        </div>
      ))}
    </div>,
    document.body,
  );
}
