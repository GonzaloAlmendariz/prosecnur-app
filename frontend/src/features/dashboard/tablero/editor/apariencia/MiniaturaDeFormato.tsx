/**
 * Miniatura de un formato: una página pequeña dibujada con las clases reales del tablero (`tb-pagina`, `tb-bloque`,
 * `tb-bloque-cab`, `tb-bloque-titulo`, `tb-seccion-titulo`) dentro de un contenedor con los atributos del tema. Así el
 * CSS de cada formato (`[data-tb-formato]`) y de cada paleta (`[data-tb-paleta]`) se ve igual aquí que en el lienzo,
 * sin una copia de sus reglas. La página se dibuja a 960 x 540 y se reduce al ancho de la tarjeta.
 *
 * Sin datos del estudio: los largos son fijos y los colores salen de la categórica del tablero.
 */

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { atributosDeTema } from "../../lector/publicado/temaDelTablero";
import type { Tablero } from "../../modelo/tipos";

const ANCHO = 960;
const ALTO = 540;

const BARRAS = [0.62, 0.48, 0.31, 0.18] as const;
const COLUMNAS = [0.42, 0.66, 0.54, 0.8, 0.7] as const;
const TONOS = ["--pulso-tablero-cat-1", "--pulso-tablero-cat-2", "--pulso-tablero-cat-3", "--pulso-tablero-cat-4", "--pulso-tablero-cat-5"] as const;

function Bloque({ titulo, children, style }: { titulo: string; children: ReactNode; style?: CSSProperties }) {
  return (
    <div className="tb-bloque tablero-mini-bloque" style={style}>
      <header className="tb-bloque-cab">
        <div className="tb-bloque-tits">
          <h3 className="tb-bloque-titulo">{titulo}</h3>
        </div>
      </header>
      <div className="tb-bloque-cuerpo tablero-mini-cuerpo">{children}</div>
    </div>
  );
}

export type MiniaturaDeFormatoProps = {
  /** Tema con el que se pinta la miniatura (el del documento con el formato o la paleta de la tarjeta). */
  tema: Tablero["tema"];
  /** Título del tablero, para que la miniatura se parezca al del analista. */
  titulo: string;
};

export function MiniaturaDeFormato({ tema, titulo }: MiniaturaDeFormatoProps) {
  const marco = useRef<HTMLDivElement | null>(null);
  const [escala, setEscala] = useState(0.3);
  useLayoutEffect(() => {
    const el = marco.current;
    if (!el) return undefined;
    const medir = () => {
      const ancho = el.getBoundingClientRect().width;
      if (ancho > 0) setEscala(ancho / ANCHO);
    };
    medir();
    if (typeof ResizeObserver === "undefined") return undefined;
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return (
    <div ref={marco} className="tablero-mini" aria-hidden="true" {...atributosDeTema(tema)}>
      <div className="tb-pagina tablero-mini-pagina" style={{ width: ANCHO, height: ALTO, transform: `scale(${escala})` } as CSSProperties}>
        <div className="tb-bloque tb-seccion tablero-mini-seccion">
          <h2 className="tb-seccion-titulo">{titulo}</h2>
        </div>
        <div className="tablero-mini-rejilla">
          <Bloque titulo="Casos" style={{ gridArea: "cifra" }}>
            <b className="tablero-mini-cifra">612</b>
          </Bloque>
          <Bloque titulo="Satisfacción general" style={{ gridArea: "barras" }}>
            <span className="tablero-mini-barras">
              {BARRAS.map((v, i) => (
                <i key={i} style={{ inlineSize: `${v * 100}%` }} />
              ))}
            </span>
          </Bloque>
          <Bloque titulo="Turno" style={{ gridArea: "dona" }}>
            <span className="tablero-mini-dona" />
          </Bloque>
          <Bloque titulo="Edad" style={{ gridArea: "columnas" }}>
            <span className="tablero-mini-columnas">
              {COLUMNAS.map((v, i) => (
                <i key={i} style={{ blockSize: `${v * 100}%`, background: `var(${TONOS[i % TONOS.length]})` }} />
              ))}
            </span>
          </Bloque>
        </div>
      </div>
    </div>
  );
}
