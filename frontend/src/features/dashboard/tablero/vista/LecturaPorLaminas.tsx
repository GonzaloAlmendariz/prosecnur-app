/**
 * Lectura por láminas (prototipo aprobado, `recorridos.js`, `R.lecturaHtml`; captura
 * `22-v14-rec-lectura`): el recorrido como una columna de láminas para leer sin presentar,
 * cada una con su número y, si quien monta lo ofrece, "Explorar el tablero" desde ella.
 *
 * Quien monta dibuja cada lámina (`dibujar`): la app con sus cifras de R, el visor con las
 * del paquete. Las láminas tienen el mismo marco (C2): el contenedor es la columna.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import type { ReactNode } from "react";
import { MousePointer2 } from "../../../../vendor/lucide-react";
import type { Recorrido } from "../modelo/tipos";
import "./lectura.css";

export type LecturaPorLaminasProps = {
  recorrido: Recorrido;
  dibujar: (indice: number) => ReactNode;
  /** "Explorar el tablero" desde una lámina. Sin él, no se ofrece. */
  alExplorar?: (indice: number) => void;
};

export function LecturaPorLaminas({ recorrido, dibujar, alExplorar }: LecturaPorLaminasProps) {
  const n = recorrido.pasos.length;
  return (
    <section className="tb-lectura-rec" aria-label={`Lectura de ${recorrido.nombre}`}>
      <header className="tb-lectura-rec-cab">
        <b>{recorrido.nombre.trim() || "Recorrido sin nombre"}</b>
        <small>{`${n} ${n === 1 ? "lámina" : "láminas"}`}</small>
      </header>
      <ol className="tb-lectura-rec-lista" data-qa-geometry-group="tablero/recorridos-lectura" data-qa-geometry-contract="equal">
        {recorrido.pasos.map((p, i) => (
          <li key={p.id} className="tb-lectura-rec-item" data-qa-geometry-member>
            <div className="tb-lectura-rec-caja">{dibujar(i)}</div>
            <div className="tb-lectura-rec-pie">
              <span>{`Lámina ${i + 1} de ${n}`}</span>
              {alExplorar ? (
                <button type="button" className="tb-lectura-rec-explorar" onClick={() => alExplorar(i)}>
                  <MousePointer2 size={14} aria-hidden="true" />
                  Explorar el tablero
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
