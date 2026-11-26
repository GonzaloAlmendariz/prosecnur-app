/**
 * Repisa del gráfico en foco (diseño, sección 3; prototipo, `repisa.js`): los demás gráficos de la escena en su franja, encima
 * de la línea del pie (`disposicion.ts`, `REPISA`), con su silueta y su nombre. En una sala chica, una pieza sola conserva
 * su silueta; con dos o tres, cada una deja solo el nombre (con la silueta no le quedaría lugar para leerlo). Pulsar uno lo pone en foco y el que estaba baja a su lugar; "Al lado" lo pone junto al que está a la
 * vista. La fuente de una relación, mientras la tarjeta del otro gráfico toma su sitio, dice la opción que lo filtra. No pide
 * cifras.
 *
 * Sin `alFoco` (la capa que sale) las piezas solo se ven. Superficie publicada: sin store, sin `src/lib`, `src/api` ni
 * `src/components`.
 */

import { Columns2 } from "../../../../vendor/lucide-react";
import type { TipoBloque } from "../modelo/tipos";
import { lugarEnRepisa } from "./disposicion";
import { Silueta } from "./Silueta";

export type PiezaDeRepisa = { clave: string; nombre: string; tipo: TipoBloque; opcion?: string | null };

export function Repisa({ piezas, alFoco, alLado }: { piezas: readonly PiezaDeRepisa[]; alFoco?: (clave: string) => void; alLado?: (clave: string) => void }) {
  if (!piezas.length) return null;
  return (
    <div className="tb-esc-repisa" role="group" aria-label="Gráficos de la escena" data-piezas={piezas.length} data-qa-geometry-group="repisa-de-foco" data-qa-geometry-contract="equal">
      {piezas.map((p, i) => {
        const l = lugarEnRepisa(i, piezas.length);
        return (
          <div
            key={p.clave}
            className={`tb-esc-rep${p.opcion ? " con-opcion" : ""}`}
            data-qa-geometry-member=""
            style={{ left: `${l.x}px`, top: `${l.y}px`, width: `${l.w}px`, height: `${l.h}px` }}
          >
            <button type="button" className="tb-esc-rep-foco" aria-label={p.opcion ? `Foco: ${p.nombre}, ${p.opcion}` : `Foco: ${p.nombre}`} title={p.nombre} onClick={alFoco ? () => alFoco(p.clave) : undefined}>
              <span className="tb-esc-rep-lugar" data-esc-silueta={p.clave}>
                <Silueta tipo={p.tipo} />
              </span>
              <span className="tb-esc-rep-txt">
                <b>{p.nombre}</b>
                {p.opcion ? <small>{p.opcion}</small> : null}
              </span>
            </button>
            <button type="button" className="tb-esc-rep-lado" aria-label={`Al lado: ${p.nombre}`} title="Al lado" onClick={alLado ? () => alLado(p.clave) : undefined}>
              <Columns2 aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
