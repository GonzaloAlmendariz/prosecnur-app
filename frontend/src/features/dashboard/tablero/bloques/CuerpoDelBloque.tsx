/**
 * Cuerpo del bloque: la caja entre el título y el pie. La celda crece con su contenido; solo pasado un tope duro
 * (`bloques.css`, `--tb-tope-cuerpo`) el cuerpo se desplaza aquí dentro, y el título y el pie no se mueven.
 *
 * - Cuando el contenido rebasa, la caja que se desplaza lo declara (`desplazamiento.ts`, que mide desde el marco para
 *   que el pie pueda decir cuántas filas hay).
 * - Los tipos que dibujan un gráfico llevan el aviso de espacio insuficiente: la hoja de estilos lo muestra, en
 *   lugar del gráfico, cuando la celda es más angosta que lo que ese dibujo necesita para leerse.
 *
 * Sin store: lo comparten la app y el visor publicado.
 */

import type { ReactNode, RefObject } from "react";
import type { ModoDeVista } from "../modelo/contratoVista";
import type { TipoBloque } from "../modelo/tipos";

/** Tipos cuyo dibujo deja de leerse por debajo de un tamaño de celda. */
export const TIPOS_CON_DIBUJO: readonly TipoBloque[] = ["dona", "radar", "lineas", "dispersion", "mapa_calor", "mapa_cobertura", "mapa_resultado"];

export function CuerpoDelBloque({ tipo, modo, caja, children }: { tipo: TipoBloque; modo: ModoDeVista; caja: RefObject<HTMLDivElement>; children: ReactNode }) {
  return (
    <div ref={caja} className="tb-bloque-cuerpo">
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
