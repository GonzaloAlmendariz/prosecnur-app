/**
 * Línea de escenas de Presentar: un tramo por escena en el borde superior de la sala. Los tramos ya vistos van llenos,
 * el de la escena a la vista se llena (con la reproducción automática, al ritmo de su duración) y los que faltan quedan
 * tenues. Al acercar el puntero la línea engorda, cada tramo dice su número y su titular, y un clic lleva a esa escena.
 *
 * Con más de `TRAMOS_CON_BOTON` escenas los tramos serían demasiado angostos para apuntarles: la línea queda como una sola
 * barra que avanza, sin botones.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useState } from "react";
import { dosCifras } from "../modelo/maquetas";

export const TRAMOS_CON_BOTON = 40;

export type LineaDeEscenasProps = {
  /** El titular de cada escena, en orden. */
  titulares: readonly string[];
  indice: number;
  /** Se pasó de la última escena: todos los tramos llenos. */
  fin: boolean;
  /** Milisegundos en que se llena el tramo actual con la reproducción automática; `null` sin ella o en pausa. */
  llenado: number | null;
  alElegir: (indice: number) => void;
};

export function LineaDeEscenas({ titulares, indice, fin, llenado, alElegir }: LineaDeEscenasProps) {
  const [sobre, setSobre] = useState<number | null>(null);
  const total = titulares.length;
  if (total > TRAMOS_CON_BOTON || total < 2) {
    const avance = total ? (fin ? 1 : (indice + 1) / total) : 0;
    return (
      <div className="tb-pres-progreso" aria-hidden="true">
        <i style={{ transform: `scaleX(${avance})` }} />
      </div>
    );
  }
  const rotulo = sobre !== null ? titulares[sobre]?.trim() ?? "" : "";
  return (
    <nav className="tb-pres-progreso tb-trayecto" aria-label="Escenas del recorrido" onPointerLeave={() => setSobre(null)}>
      <ol className="tb-trayecto-tramos">
        {titulares.map((t, i) => {
          const estado = fin || i < indice ? "vista" : i === indice ? "actual" : "falta";
          return (
            <li key={i}>
              <button
                type="button"
                className="tb-trayecto-tramo"
                data-estado={estado}
                aria-current={i === indice && !fin ? "step" : undefined}
                aria-label={`Escena ${i + 1}${t.trim() ? `: ${t.trim()}` : ""}`}
                onPointerEnter={() => setSobre(i)}
                onFocus={() => setSobre(i)}
                onBlur={() => setSobre(null)}
                onClick={(e) => {
                  alElegir(i);
                  e.currentTarget.blur();
                }}
              >
                <i
                  key={estado === "actual" && llenado !== null ? `auto-${i}` : estado}
                  className={estado === "actual" && llenado !== null ? "is-llenando" : undefined}
                  style={estado === "actual" && llenado !== null ? { animationDuration: `${llenado}ms` } : undefined}
                />
              </button>
            </li>
          );
        })}
      </ol>
      {sobre !== null ? (
        <span className="tb-trayecto-rotulo" role="presentation" style={{ left: `${((sobre + 0.5) / total) * 100}%` }} data-lado={sobre < total * 0.2 ? "inicio" : sobre > total * 0.8 ? "fin" : "centro"}>
          <b>{dosCifras(sobre + 1)}</b>
          {rotulo ? <span>{rotulo}</span> : null}
        </span>
      ) : null}
    </nav>
  );
}
