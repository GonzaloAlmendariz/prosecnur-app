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
    case "areas":
      // Las áreas ordenadas se ven como un ranking de áreas, de mayor a menor.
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
    case "cruce":
      return (
        <span className="tablero-mini is-escala">
          {[0, 1, 2].map((k) => (
            <span key={k}>
              {[1, 3, 5].map((t) => (
                <i key={t} style={{ "--t": TONOS_SECUENCIA[t], flexGrow: [20, 40, 30][(t + k) % 3] } as CSSProperties} />
              ))}
            </span>
          ))}
        </span>
      );
    case "mapa_calor":
      return (
        <span className="tablero-mini is-calor">
          {[2, 4, 1, 5, 3, 2, 4, 5, 1].map((t, k) => (
            <i key={k} style={{ "--t": TONOS_SECUENCIA[t] } as CSSProperties} />
          ))}
        </span>
      );
    case "radar":
      return (
        <span className="tablero-mini is-dona">
          <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false">
            <polygon points="20,4 35,15 29,34 11,34 5,15" style={{ fill: "none", stroke: "var(--pulso-border-strong)" }} />
            <polygon points="20,9 30,16 25,29 14,27 10,16" style={{ fill: "color-mix(in srgb, var(--pulso-data-seq-4) 25%, transparent)", stroke: TONOS_SECUENCIA[4], strokeWidth: 1.5 }} />
          </svg>
        </span>
      );
    case "mapa_cobertura":
    case "mapa_resultado":
      // Tres áreas vecinas con tonos de la rampa del mapa; en cobertura, burbujas sobre su centro.
      return (
        <span className="tablero-mini is-dona">
          <svg viewBox="0 0 60 30" aria-hidden="true" focusable="false" style={{ width: 60, height: 30 }}>
            <path d="M4 6 L24 3 L28 16 L10 22 Z" style={{ fill: tipo === "mapa_resultado" ? TONOS_SECUENCIA[2] : "var(--pulso-surface-2)", stroke: "var(--pulso-border-strong)" }} />
            <path d="M24 3 L50 7 L44 20 L28 16 Z" style={{ fill: tipo === "mapa_resultado" ? TONOS_SECUENCIA[4] : "var(--pulso-surface-2)", stroke: "var(--pulso-border-strong)" }} />
            <path d="M10 22 L28 16 L44 20 L36 28 L14 28 Z" style={{ fill: tipo === "mapa_resultado" ? TONOS_SECUENCIA[1] : "var(--pulso-surface-2)", stroke: "var(--pulso-border-strong)" }} />
            {tipo === "mapa_cobertura" ? (
              <>
                <circle cx="16" cy="12" r="4" style={{ fill: TONOS_SECUENCIA[4] }} />
                <circle cx="37" cy="11" r="5.5" style={{ fill: TONOS_SECUENCIA[4] }} />
                <circle cx="26" cy="23" r="3" style={{ fill: TONOS_SECUENCIA[4] }} />
              </>
            ) : null}
          </svg>
        </span>
      );
    case "lineas":
      return (
        <span className="tablero-mini is-dona">
          <svg viewBox="0 0 60 30" aria-hidden="true" focusable="false" style={{ width: 60, height: 30 }}>
            <polyline points="4,22 22,14 40,17 56,6" style={{ fill: "none", stroke: TONOS_CATEGORICOS[0], strokeWidth: 2 }} />
            <polyline points="4,26 22,24 40,20 56,18" style={{ fill: "none", stroke: TONOS_CATEGORICOS[2], strokeWidth: 2 }} />
          </svg>
        </span>
      );
    case "dispersion":
      return (
        <span className="tablero-mini is-dona">
          <svg viewBox="0 0 60 30" aria-hidden="true" focusable="false" style={{ width: 60, height: 30 }}>
            <polyline points="2,2 2,28 58,28" style={{ fill: "none", stroke: "var(--pulso-border-strong)" }} />
            {[
              [12, 20],
              [24, 12],
              [36, 16],
              [48, 7],
            ].map(([x, y]) => (
              <circle key={x} cx={x} cy={y} r="2.6" style={{ fill: TONOS_SECUENCIA[4] }} />
            ))}
          </svg>
        </span>
      );
    case "hallazgo":
      return (
        <span className="tablero-mini is-cifra">
          <b />
          <i />
          <i />
        </span>
      );
    case "texto":
    case "ficha_tecnica":
      return <span className="tablero-mini is-texto">{largos([92, 80, 86, 54])}</span>;
    case "corte":
      return (
        <span className="tablero-mini is-fichas">
          {[0, 1, 2].map((k) => (
            <i key={k} />
          ))}
        </span>
      );
    case "imagen":
      return (
        <span className="tablero-mini is-dona">
          <svg viewBox="0 0 40 30" aria-hidden="true" focusable="false" style={{ width: 40, height: 30 }}>
            <rect x="2" y="2" width="36" height="26" rx="3" style={{ fill: "none", stroke: "var(--pulso-border-strong)" }} />
            <polyline points="6,24 16,14 24,20 30,15 36,22" style={{ fill: "none", stroke: TONOS_SECUENCIA[3], strokeWidth: 1.5 }} />
          </svg>
        </span>
      );
    default:
      return <span className="tablero-mini" />;
  }
}
