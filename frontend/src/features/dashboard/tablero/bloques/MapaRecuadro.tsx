/**
 * Recuadro de ampliación del mapa (tercera pasada de los mapas, 2026-11-25): un segundo marco con la zona densa del
 * centro agrandada, unido al mapa por un contorno fino que marca qué zona amplía (`mapaEncuadre.ts` decide su zona, su
 * factor y su lugar). Las áreas se dibujan con su contorno real, el mismo color y las mismas marcas que en el mapa;
 * las que aun agrandadas miden menos que un blanco de 24 px llevan un blanco invisible de ese tamaño en su centro.
 *
 * Vive dentro del SVG del mapa. No calcula ninguna cifra.
 */

import type { ReactNode } from "react";
import type { Recuadro } from "./mapaEncuadre";

/** Lo que el recuadro necesita para dibujar: los caminos de contexto, las áreas del estudio y sus blancos. */
export type RecuadroProps = {
  recuadro: Recuadro;
  id: string;
  /** Caminos de las áreas de alrededor que cruzan la zona (sin interacción). */
  contexto: readonly { clave: string; d: string }[];
  /** Las áreas del estudio, ya armadas por el mapa (con su color, sus clases y su interacción). */
  areas: ReactNode;
  /** Blancos de las áreas que aun agrandadas no llegan a 24 px: centro y radio en unidades de la zona. */
  blancos: ReactNode;
  /** Trazo que resalta el área enfocada, encima de las demás. */
  realce?: ReactNode;
};

/** Esquinas que unen la zona con el marco: las dos que no se cruzan con el recuadro (de un lado a otro). */
function guias(r: Recuadro): [number, number, number, number][] {
  const { zona: z, marco: m } = r;
  const izquierda = m.x1 <= z.x0;
  const derecha = m.x0 >= z.x1;
  const arriba = m.y1 <= z.y0;
  if (izquierda || derecha) {
    const xz = izquierda ? z.x0 : z.x1;
    const xm = izquierda ? m.x1 : m.x0;
    return [
      [xz, z.y0, xm, m.y0],
      [xz, z.y1, xm, m.y1],
    ];
  }
  const yz = arriba ? z.y0 : z.y1;
  const ym = arriba ? m.y1 : m.y0;
  return [
    [z.x0, yz, m.x0, ym],
    [z.x1, yz, m.x1, ym],
  ];
}

export function RecuadroDelMapa({ recuadro, id, contexto, areas, blancos, realce }: RecuadroProps) {
  const { zona, marco, k } = recuadro;
  const transformar = `translate(${marco.x0.toFixed(2)} ${marco.y0.toFixed(2)}) scale(${k.toFixed(4)}) translate(${(-zona.x0).toFixed(2)} ${(-zona.y0).toFixed(2)})`;
  return (
    <g className="tb-mapa-recuadro">
      <defs>
        <clipPath id={id}>
          <rect x={marco.x0} y={marco.y0} width={marco.x1 - marco.x0} height={marco.y1 - marco.y0} rx={4} />
        </clipPath>
      </defs>
      {/* La zona que se amplía, en el mapa, y las guías que la unen con el marco. */}
      <g className="tb-mapa-recuadro-guia" aria-hidden="true">
        <rect x={zona.x0} y={zona.y0} width={zona.x1 - zona.x0} height={zona.y1 - zona.y0} vectorEffect="non-scaling-stroke" />
        {guias(recuadro).map(([x1, y1, x2, y2], i) => (
          <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} vectorEffect="non-scaling-stroke" />
        ))}
      </g>
      <rect className="tb-mapa-recuadro-marco" x={marco.x0} y={marco.y0} width={marco.x1 - marco.x0} height={marco.y1 - marco.y0} rx={4} vectorEffect="non-scaling-stroke" />
      <g clipPath={`url(#${id})`}>
        <g transform={transformar}>
          <g aria-hidden="true">
            {contexto.map((c) => (
              <path key={c.clave} className="tb-mapa-contexto" d={c.d} vectorEffect="non-scaling-stroke" />
            ))}
          </g>
          <g>{areas}</g>
          {realce}
          <g>{blancos}</g>
        </g>
      </g>
      <rect className="tb-mapa-recuadro-borde" x={marco.x0} y={marco.y0} width={marco.x1 - marco.x0} height={marco.y1 - marco.y0} rx={4} vectorEffect="non-scaling-stroke" aria-hidden="true" />
    </g>
  );
}
