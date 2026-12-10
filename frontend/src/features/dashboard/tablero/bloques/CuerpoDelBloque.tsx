/**
 * Cuerpo del bloque: la caja entre el título y el pie. La celda crece con su contenido; solo pasado un tope duro
 * (`bloques.css`, `--tb-tope-cuerpo`) el cuerpo se desplaza aquí dentro, y el título y el pie no se mueven.
 *
 * - Cuando el contenido rebasa, la caja que se desplaza lo declara (`desplazamiento.ts`, que mide desde el marco para
 *   que el pie pueda decir cuántas filas hay).
 * - Los tipos que dibujan un gráfico llevan la frase de su tabla de capacidad ("El mapa necesita más espacio.",
 *   `modelo/capacidadDeTipos.ts`): la hoja de estilos la muestra, en lugar del gráfico, cuando la celda es más angosta
 *   que lo que ese dibujo necesita para leerse. Es una sola frase, igual para quien arma y para quien lee.
 *
 * Sin store: lo comparten la app y el visor publicado.
 */

import type { ReactNode, RefObject } from "react";
import { CAPACIDAD } from "../modelo/capacidadDeTipos";
import type { ModoDeVista } from "../modelo/contratoVista";
import type { TipoBloque } from "../modelo/tipos";

/** Tipos cuyo dibujo deja de leerse por debajo de un tamaño de celda. */
export const TIPOS_CON_DIBUJO: readonly TipoBloque[] = ["dona", "radar", "lineas", "dispersion", "mapa_calor", "mapa_cobertura", "mapa_resultado"];

export function CuerpoDelBloque({ tipo, caja, children }: { tipo: TipoBloque; modo: ModoDeVista; caja: RefObject<HTMLDivElement | null>; children: ReactNode }) {
  return (
    <div ref={caja} className="tb-bloque-cuerpo">
      {children}
      {TIPOS_CON_DIBUJO.includes(tipo) ? (
        <div className="tb-bloque-chico tb-estado tb-estado-vacio" data-tb-chico="">
          <b className="tb-estado-titulo">{CAPACIDAD[tipo].causaDeTamano}</b>
        </div>
      ) : null}
    </div>
  );
}
