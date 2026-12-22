/**
 * Cierre de Presentar, tras la última escena: el nombre del recorrido, sus escenas en una lista para volver a cualquiera
 * (en la ronda de preguntas se vuelve a "la del mapa" o "la de la cifra") y las acciones de salida.
 *
 * Conserva la caja `.tb-pres-final` y su hueco para lo respondido en vivo (`extra`), que la app llena por un portal.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import type { ReactNode } from "react";
import { MousePointer2, Undo2, X } from "../../../../vendor/lucide-react";
import { dosCifras } from "../modelo/maquetas";

export type CierreDelRecorridoProps = {
  nombre: string;
  titulares: readonly string[];
  /** "escena" o "lámina". */
  unidad: string;
  alIr: (indice: number) => void;
  alInicio: () => void;
  alExplorar?: () => void;
  alTerminar: () => void;
  /** El hueco de lo respondido en vivo (solo la app). */
  extra?: ReactNode;
};

export function CierreDelRecorrido({ nombre, titulares, unidad, alIr, alInicio, alExplorar, alTerminar, extra }: CierreDelRecorridoProps) {
  const total = titulares.length;
  const Unidades = unidad === "escena" ? "Escenas" : "Láminas";
  return (
    <div className="tb-pres-final">
      <div className="tb-cierre">
        <div className="tb-cierre-cab">
          {/* Solo el anuncio es la región viva: la lista de escenas no se lee entera al llegar al fin. */}
          <b role="status">Fin del recorrido</b>
          <span>{`${nombre}, ${total} ${total === 1 ? unidad : `${unidad}s`}`}</span>
          <div className="tb-pres-final-acciones">
            <button type="button" className="tb-pres-b is-texto tb-cierre-principal" onClick={alInicio}>
              <Undo2 size={15} aria-hidden="true" />
              Volver al inicio
            </button>
            {alExplorar ? (
              <button type="button" className="tb-pres-b is-texto" onClick={alExplorar}>
                <MousePointer2 size={15} aria-hidden="true" />
                Explorar el tablero
              </button>
            ) : null}
            <button type="button" className="tb-pres-b is-texto" onClick={alTerminar}>
              <X size={15} aria-hidden="true" />
              Terminar
            </button>
          </div>
          {extra}
        </div>
        {total > 1 ? (
          <nav className="tb-cierre-indice" aria-label={`${Unidades} del recorrido`}>
            <span className="tb-cierre-rotulo">{Unidades}</span>
            <ol>
              {titulares.map((t, i) => (
                <li key={i}>
                  <button type="button" className="tb-cierre-escena" onClick={() => alIr(i)}>
                    <b>{dosCifras(i + 1)}</b>
                    <span>{t.trim() || `${unidad === "escena" ? "Escena" : "Lámina"} ${i + 1}`}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        ) : null}
      </div>
    </div>
  );
}
