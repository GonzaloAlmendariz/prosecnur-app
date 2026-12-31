/**
 * Copia para imprimir o guardar como PDF (prototipo aprobado, `recorridos.js`,
 * `R.prepararImpresion`; capturas `22-v14-rec2-impresion`,
 * `22-v18-rec2-x1-imprimir-acnur_acg`; hallazgo X1): una página de 1280 x 720 por paso, sin la
 * interfaz. Se imprime con el diálogo del sistema, que también guarda como PDF; no depende de
 * descargas.
 *
 * - Con `escenas`: cada escena completa, con las piezas ya en su sitio, en un escenario quieto (una
 *   cifra a medio contar no se imprime). La copia sabe sola cuándo todas tienen sus cifras.
 * - Sin `escenas`: quien monta dibuja cada lámina (`dibujar`) y avisa cuándo todas tienen sus
 *   cifras (`lista`).
 *
 * Recién con todo listo se abre el diálogo, después de que los mapas terminan de dibujarse y
 * cada pieza se ajusta a su caja (la lista de áreas nunca queda sobre el pie, X1).
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { escenasDelRecorrido } from "../escenas/entradas";
import { ajustarEscena } from "../escenas/EscenaDibujada";
import { Escenario } from "../escenas/Escenario";
import type { FuenteDeEscenas } from "../escenas/fuente";
import { ajustarLamina } from "./Lamina";
import "./impresion.css";

/** Espera tras tener las cifras: los mapas terminan de dibujarse después de montar (X1). */
export const ESPERA_ANTES_DE_IMPRIMIR_MS = 450;
/** Entre el último ajuste y el diálogo: las anotaciones se colocan de nuevo en el cuadro siguiente al ajuste. */
const MARGEN_PARA_LAS_ANOTACIONES_MS = 150;

const HOJA_DE_LAMINAS = "@media print { @page { size: 1280px 720px; margin: 0; } }";

export type ImpresionDeLaminasProps = {
  total: number;
  /** La lámina `indice`, sin movimiento. Sin `escenas`. */
  dibujar?: (indice: number) => ReactNode;
  /** Todas las láminas tienen sus cifras. Sin `escenas`; con ellas, la copia lo sabe sola. */
  lista?: boolean;
  /** Las escenas del recorrido con su origen de cifras. */
  escenas?: FuenteDeEscenas;
  /** Se cerró el diálogo de impresión (o se canceló). */
  alTerminar: () => void;
  /** Abre el diálogo del sistema; por defecto `window.print`. */
  imprimir?: () => void;
};

/** Escenas que ya tienen sus cifras, por posición. */
function useEscenasListas(total: number) {
  const [listas, setListas] = useState<ReadonlySet<number>>(() => new Set());
  const avisos = useRef(new Map<number, (listo: boolean) => void>());
  const alListoDe = useCallback((i: number) => {
    let f = avisos.current.get(i);
    if (!f) {
      f = (listo: boolean) =>
        setListas((antes) => {
          if (antes.has(i) === listo) return antes;
          const nuevo = new Set(antes);
          if (listo) nuevo.add(i);
          else nuevo.delete(i);
          return nuevo;
        });
      avisos.current.set(i, f);
    }
    return f;
  }, []);
  return { todas: listas.size >= total, alListoDe };
}

export function ImpresionDeLaminas({ total, dibujar, lista, escenas: fuente, alTerminar, imprimir }: ImpresionDeLaminasProps) {
  const escenas = useMemo(() => (fuente ? escenasDelRecorrido(fuente.tablero, fuente.recorrido) : null), [fuente]);
  const { todas, alListoDe } = useEscenasListas(escenas ? escenas.length : total);
  const preparada = escenas ? todas : lista === true;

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
    if (!preparada) return undefined;
    // Se mide otra vez el contenido real antes de imprimir, con tiempo para que las anotaciones se vuelvan a colocar
    // sobre el dibujo ya ajustado (lo hacen en el cuadro siguiente): la copia sale igual que la pantalla.
    const medir = window.setTimeout(() => {
      document.querySelectorAll<HTMLElement>(".tb-impresion .tb-lam").forEach((lam) => (lam.classList.contains("tb-esc") ? ajustarEscena(lam) : ajustarLamina(lam)));
    }, Math.max(0, ESPERA_ANTES_DE_IMPRIMIR_MS - MARGEN_PARA_LAS_ANOTACIONES_MS));
    const t = window.setTimeout(() => {
      const raiz = document.querySelector(".tb-impresion");
      raiz?.setAttribute("data-lista", "");
      (imprimir ?? (() => window.print()))();
    }, ESPERA_ANTES_DE_IMPRIMIR_MS);
    return () => {
      window.clearTimeout(medir);
      window.clearTimeout(t);
    };
  }, [preparada, imprimir]);

  return createPortal(
    <div className="tb-impresion" aria-hidden="true">
      {/* El tamaño de la hoja va con la copia: en la hoja de estilos regía también al imprimir el tablero. */}
      <style>{HOJA_DE_LAMINAS}</style>
      {fuente && escenas
        ? escenas.map((e, i) => (
            <div key={e.id} className="tb-impresion-pagina">
              <Escenario fuente={fuente} escenas={escenas} indice={i} movimientoReducido quieto alListo={alListoDe(i)} />
            </div>
          ))
        : Array.from({ length: total }, (_, i) => (
            <div key={i} className="tb-impresion-pagina">
              {dibujar?.(i)}
            </div>
          ))}
    </div>,
    document.body,
  );
}
