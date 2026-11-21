/**
 * Dibujo esquemático de un tipo de bloque para la pestaña Bloques de la
 * biblioteca (prototipo aprobado, `22-v14-maq-despues-biblioteca-bloques`).
 * No lleva cifras del estudio: es la forma del bloque, con largos fijos de
 * muestra y sin números que se puedan leer como un resultado.
 */

import type { CSSProperties } from "react";
import { TONOS_CATEGORICOS, TONOS_SECUENCIA } from "../../bloques/partes";
import type { TipoBloque } from "../../modelo/tipos";

const largos = (xs: number[]) => xs.map((x, i) => <i key={i} style={{ "--l": `${x}%` } as CSSProperties} />);

export function MiniaturaDeTipo({ tipo }: { tipo: TipoBloque }) {
  switch (tipo) {
    case "cifra":
      return (
        <span className="tablero-mini is-cifra">
          <b />
          <i />
        </span>
      );
    case "fila_cifras":
      return (
        <span className="tablero-mini is-fila">
          {[0, 1, 2].map((k) => (
            <span key={k}>
              <b />
              <i />
            </span>
          ))}
        </span>
      );
    case "barras":
    case "multiple":
      return <span className="tablero-mini is-barras">{largos(tipo === "barras" ? [86, 58, 34, 18] : [92, 70, 44, 30, 16])}</span>;
    case "ranking":
      return (
        <span className="tablero-mini is-ranking">
          {[90, 64, 42, 26].map((l, k) => (
            <span key={k}>
              <em />
              <i style={{ "--l": `${l}%` } as CSSProperties} />
            </span>
          ))}
        </span>
      );
    case "escala":
      return (
        <span className="tablero-mini is-escala">
          {[0, 1, 2].map((k) => (
            <span key={k}>
              {[1, 2, 3, 4, 5].map((t) => (
                <i key={t} style={{ "--t": TONOS_SECUENCIA[t], flexGrow: [8, 14, 22, 36, 20][(t + k) % 5] } as CSSProperties} />
              ))}
            </span>
          ))}
        </span>
      );
    case "dona":
      return (
        <span className="tablero-mini is-dona">
          <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false">
            <circle cx="20" cy="20" r="14" fill="none" strokeWidth="7" pathLength={100} strokeDasharray="58 42" strokeDashoffset="25" style={{ stroke: TONOS_CATEGORICOS[0] }} />
            <circle cx="20" cy="20" r="14" fill="none" strokeWidth="7" pathLength={100} strokeDasharray="42 58" strokeDashoffset="-33" style={{ stroke: TONOS_CATEGORICOS[2] }} />
          </svg>
        </span>
      );
    case "tabla":
      return (
        <span className="tablero-mini is-tabla">
          {[0, 1, 2, 3].map((k) => (
            <span key={k}>
              <i />
              <i />
              <i />
            </span>
          ))}
        </span>
      );
    default:
      return <span className="tablero-mini" />;
  }
}
