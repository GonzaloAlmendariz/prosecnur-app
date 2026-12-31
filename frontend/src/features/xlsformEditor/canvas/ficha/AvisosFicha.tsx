// Avisos de la pieza en su ficha (C22): los mismos que marcan su fila en la Estructura (sin lista, código repetido,
// fila rota…), con su detalle. Sin avisos no ocupa lugar.

import { ArrowRight, Circle, CircleAlert, TriangleAlert } from "../../../../vendor/lucide-react";
import type { ArregloDiagnostico, BuilderDiagnostic } from "../../types";

export function AvisosFicha({ avisos, onIrALista, onArreglar }: {
  avisos: readonly BuilderDiagnostic[];
  /** Abre "Listas de opciones" en la lista donde se corrige el aviso, cuando el aviso la nombra. */
  onIrALista?: (lista: string) => void;
  /** Aplica la corrección de un aviso. */
  onArreglar?: (arreglo: ArregloDiagnostico) => void;
}) {
  const visibles = avisos.filter((a) => a.level !== "info" || a.pendiente);
  if (!visibles.length) return null;
  return (
    <ul className="xfh-avisos" aria-label="Avisos de esta pieza">
      {visibles.map((a) => (
        <li key={a.id} className={`xfh-aviso is-${a.pendiente ? "pendiente" : a.level}`}>
          {a.pendiente ? <Circle size={15} aria-hidden="true" /> : a.level === "error" ? <CircleAlert size={15} aria-hidden="true" /> : <TriangleAlert size={15} aria-hidden="true" />}
          <div>
            <b>{a.title}</b>
            {a.detail ? <p>{a.detail}</p> : null}
            {onArreglar && (a.arreglo || a.revisar) ? (
              <div className="xfh-aviso__acciones">
                {[a.arreglo, a.revisar].map((x) => x ? (
                  <button key={x.etiqueta} type="button" className="xfh-aviso__arreglar" onClick={() => onArreglar(x)}>{x.etiqueta}</button>
                ) : null)}
              </div>
            ) : null}
            {a.lista && onIrALista ? (
              <button type="button" className="xfh-aviso__ir" onClick={() => onIrALista(a.lista!)}>
                Ver la lista <code>{a.lista}</code> <ArrowRight size={12} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
