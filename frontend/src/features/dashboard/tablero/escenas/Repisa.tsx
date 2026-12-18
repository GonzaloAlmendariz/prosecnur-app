/**
 * Repisa del gráfico en foco (diseño, sección 3; prototipo, `repisa.js`): los demás gráficos de la escena en su franja, encima
 * de la línea del pie (`disposicion.ts`, `REPISA`). La fila dice qué es ("También en esta escena") y cada pieza dice lo que
 * hace sin que haya que adivinarlo (pedido del dueño del producto del 2026-12-18: "alguien que no maneja la presentación no
 * sabe que tiene que darle clic"):
 *
 * - la pieza entera es el botón "Ampliar": el ícono de ampliar, el mismo que aparece al pasar sobre un gráfico de la escena, y
 *   el nombre del gráfico. Pulsarla lo pone en foco y el que estaba baja a su lugar;
 * - "Ver los dos", con su texto, lo pone junto al que está a la vista.
 *
 * La silueta de cada gráfico se retiró el mismo día ("esa miniatura no se ve bien"): una forma genérica, sin cifras, no
 * dejaba reconocer el gráfico y competía con su nombre. El ícono de ampliar es el lugar al que vuela el gráfico que baja.
 *
 * La fuente de una relación, mientras la tarjeta del otro gráfico toma su sitio, dice la opción que lo filtra. No pide cifras.
 *
 * Sin `alFoco` (la capa que sale) las piezas solo se ven. Superficie publicada: sin store, sin `src/lib`, `src/api` ni
 * `src/components`.
 */

import { Columns2, Maximize2 } from "../../../../vendor/lucide-react";
import type { TipoBloque } from "../modelo/tipos";
import { lugarDelRotuloDeRepisa, lugarEnRepisa } from "./disposicion";

export type PiezaDeRepisa = { clave: string; nombre: string; tipo: TipoBloque; opcion?: string | null };

export const ROTULO_DE_REPISA = "También en esta escena";
export const VER_LOS_DOS = "Ver los dos";

export function Repisa({ piezas, alFoco, alLado }: { piezas: readonly PiezaDeRepisa[]; alFoco?: (clave: string) => void; alLado?: (clave: string) => void }) {
  if (!piezas.length) return null;
  const rotulo = lugarDelRotuloDeRepisa(piezas.length);
  return (
    <div className="tb-esc-repisa" role="group" aria-label={ROTULO_DE_REPISA} data-piezas={piezas.length} data-qa-geometry-group="repisa-de-foco" data-qa-geometry-contract="equal">
      <span className="tb-esc-rep-rotulo" aria-hidden="true" style={{ left: `${rotulo.x}px`, top: `${rotulo.y}px`, width: `${rotulo.w}px`, height: `${rotulo.h}px` }}>
        {ROTULO_DE_REPISA}
      </span>
      {piezas.map((p, i) => {
        const l = lugarEnRepisa(i, piezas.length);
        return (
          <div
            key={p.clave}
            className={`tb-esc-rep${p.opcion ? " con-opcion" : ""}`}
            data-qa-geometry-member=""
            style={{ left: `${l.x}px`, top: `${l.y}px`, width: `${l.w}px`, height: `${l.h}px` }}
          >
            <button
              type="button"
              className="tb-esc-rep-foco"
              aria-label={p.opcion ? `Ampliar: ${p.nombre}, ${p.opcion}` : `Ampliar: ${p.nombre}`}
              title={`Ampliar: ${p.nombre}`}
              onClick={alFoco ? () => alFoco(p.clave) : undefined}
            >
              <span className="tb-esc-rep-lugar" data-esc-silueta={p.clave} aria-hidden="true">
                <Maximize2 />
              </span>
              <span className="tb-esc-rep-txt">
                <b>{p.nombre}</b>
                {p.opcion ? <small>{p.opcion}</small> : null}
              </span>
            </button>
            <button type="button" className="tb-esc-rep-lado" aria-label={`${VER_LOS_DOS}: ${p.nombre}`} title={`${VER_LOS_DOS}: el que está a la vista y ${p.nombre}`} onClick={alLado ? () => alLado(p.clave) : undefined}>
              <Columns2 aria-hidden="true" />
              <span>{VER_LOS_DOS}</span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
