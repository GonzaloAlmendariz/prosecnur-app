/**
 * El botón "Ajustar alto" al pie de cada bloque del lienzo que deja opciones fuera (`altoQueFalta.ts`). Va en la capa de
 * pantalla, sin escala, en la línea de la base. Un bloque que ya lleva un aviso de límite no lo muestra: el aviso ocupa
 * ese lugar y su salida es otra.
 */

import { useRef } from "react";

import { PulsoButton } from "../../../../../components/PulsoButton";
import type { Bloque } from "../../modelo/tipos";
import { escalarRect, rectDe, type Pasos } from "../geometriaLienzo";
import { altoQueMuestraTodo, useBloquesRecortados } from "./altoQueFalta";

export type AjustarAltoProps = {
  bloques: readonly Bloque[];
  pasos: Pasos;
  escala: number;
  titulo: (b: Bloque) => string;
  /** Bloques que no lo muestran. */
  sinBoton: (id: string) => boolean;
  /** Suma filas al bloque. */
  alAjustar: (id: string, filas: number) => void;
};

export function AjustarAlto({ bloques, pasos, escala, titulo, sinBoton, alAjustar }: AjustarAltoProps) {
  const raiz = useRef<HTMLDivElement | null>(null);
  const recortados = useBloquesRecortados(raiz);
  const ajustar = (b: Bloque) => {
    const celda = document.querySelector<HTMLElement>(`.tablero-lienzo-rejilla .tablero-celda[data-bloque="${CSS.escape(b.id)}"]`);
    const alto = celda ? altoQueMuestraTodo(celda) : null;
    // Si la medida no crece (la última fila entra por un píxel), una fila más la muestra entera.
    alAjustar(b.id, Math.max(1, (alto ?? 0) - b.posicion.alto));
  };
  return (
    <div className="tablero-ajustar-alto-capa" ref={raiz}>
      {bloques.filter((b) => recortados.includes(b.id) && !sinBoton(b.id)).map((b) => {
        const r = escalarRect(rectDe(b.posicion, pasos), escala);
        return (
          <div key={b.id} className="tablero-ajustar-alto" style={{ left: `${r.left + r.width}px`, top: `${r.top + r.height}px` }}>
            <PulsoButton variant="secondary" size="sm" aria-label={`Ajustar alto de ${titulo(b)}`} title="Muestra todas las opciones" onClick={() => ajustar(b)}>
              Ajustar alto
            </PulsoButton>
          </div>
        );
      })}
    </div>
  );
}
