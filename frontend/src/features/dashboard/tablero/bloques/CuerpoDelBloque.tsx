/**
 * Cuerpo del bloque: la caja entre el título y el pie. La celda crece con su contenido; solo pasado un tope duro
 * (`bloques.css`, `--tb-tope-cuerpo`) el cuerpo se desplaza aquí dentro, y el título y el pie no se mueven.
 *
 * - Cuando el contenido rebasa el cuerpo, la caja lo declara (`data-desplaza`, y `data-fin` al llegar al final) para
 *   que la hoja muestre la barra de desplazamiento y desvanezca el borde inferior; en el lector recibe además el
 *   foco del teclado para recorrerla con las flechas.
 * - Los tipos que dibujan un gráfico llevan el aviso de espacio insuficiente: la hoja de estilos lo muestra, en
 *   lugar del gráfico, cuando la celda es más angosta que lo que ese dibujo necesita para leerse.
 *
 * Sin store: lo comparten la app y el visor publicado.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ModoDeVista } from "../modelo/contratoVista";
import type { TipoBloque } from "../modelo/tipos";

/** Tipos cuyo dibujo deja de leerse por debajo de un tamaño de celda. */
export const TIPOS_CON_DIBUJO: readonly TipoBloque[] = ["dona", "radar", "lineas", "dispersion", "mapa_calor", "mapa_cobertura", "mapa_resultado"];

/**
 * ¿El contenido rebasa la caja, y ya se llegó a su final? Se vuelve a medir cuando cambia el tamaño de la caja o de
 * lo que contiene, y al desplazarla.
 */
function useRebasa(caja: React.RefObject<HTMLDivElement | null>, activo: boolean): { rebasa: boolean; fin: boolean } {
  const [estado, setEstado] = useState({ rebasa: false, fin: false });
  useEffect(() => {
    const el = caja.current;
    if (!activo || !el || typeof ResizeObserver === "undefined") return undefined;
    const medir = () => {
      const rebasa = el.scrollHeight > el.clientHeight + 4;
      const fin = rebasa && el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
      setEstado((e) => (e.rebasa === rebasa && e.fin === fin ? e : { rebasa, fin }));
    };
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    for (const hijo of el.children) ro.observe(hijo);
    el.addEventListener("scroll", medir, { passive: true });
    medir();
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", medir);
    };
  }, [caja, activo]);
  return estado;
}

export function CuerpoDelBloque({ tipo, modo, titulo, children }: { tipo: TipoBloque; modo: ModoDeVista; titulo: string; children: ReactNode }) {
  const caja = useRef<HTMLDivElement | null>(null);
  // Una lámina no se desplaza. En el lienzo el contenido es inerte: se ve que sigue, pero solo el lector lo recorre.
  const { rebasa, fin } = useRebasa(caja, modo !== "lamina");
  const recorre = rebasa && modo === "lector";
  return (
    <div
      ref={caja}
      className="tb-bloque-cuerpo"
      data-desplaza={rebasa ? "si" : undefined}
      data-fin={fin ? "si" : undefined}
      tabIndex={recorre ? 0 : undefined}
      role={recorre ? "group" : undefined}
      aria-label={recorre ? `Contenido de ${titulo}` : undefined}
    >
      {children}
      {TIPOS_CON_DIBUJO.includes(tipo) ? (
        <div className="tb-bloque-chico tb-estado tb-estado-vacio" data-tb-chico="">
          <b className="tb-estado-titulo">Espacio insuficiente</b>
          {modo === "editor" ? <span className="tb-estado-causa">Agranda el bloque para ver el gráfico.</span> : null}
        </div>
      ) : null}
    </div>
  );
}
