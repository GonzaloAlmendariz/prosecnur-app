/**
 * Silueta de un gráfico en la repisa del foco: la forma de su tipo, sin sus cifras. La repisa no pide nada al motor, así que
 * una silueta con valores podría ser la de otro filtro; con la forma basta para reconocer el gráfico junto a su nombre.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import type { ReactNode } from "react";
import type { TipoBloque } from "../modelo/tipos";

const fila = (y: number, ancho: number, alto = 6): ReactNode => (
  <g key={y}>
    <rect className="tb-sil-pista" x="2" y={y} width="60" height={alto} rx="1.4" />
    <rect className="tb-sil-barra" x="2" y={y} width={ancho} height={alto} rx="1.4" />
  </g>
);

const apilada = (y: number, cortes: readonly number[]): ReactNode => {
  let x = 2;
  return cortes.map((w, i) => {
    const r = <rect key={`${y}-${i}`} className={`tb-sil-tramo is-${i + 1}`} x={x} y={y} width={w - 0.6} height="7" />;
    x += w;
    return r;
  });
};

function dibujo(tipo: TipoBloque): ReactNode {
  switch (tipo) {
    case "dona":
      return (
        <g fill="none" strokeWidth="6.5">
          <circle className="tb-sil-tramo is-1" cx="32" cy="20" r="12.5" pathLength={100} strokeDasharray="56 44" strokeDashoffset="25" />
          <circle className="tb-sil-tramo is-2" cx="32" cy="20" r="12.5" pathLength={100} strokeDasharray="30 70" strokeDashoffset="-31" />
          <circle className="tb-sil-tramo is-3" cx="32" cy="20" r="12.5" pathLength={100} strokeDasharray="14 86" strokeDashoffset="-61" />
        </g>
      );
    case "escala":
    case "cruce":
    case "comparar":
      return [apilada(5, [10, 14, 16, 20]), apilada(16.5, [6, 12, 18, 24]), apilada(28, [14, 16, 14, 16])];
    case "mapa_cobertura":
    case "mapa_resultado":
    case "areas":
      return (
        <g className="tb-sil-mapa">
          <path d="M14 8L28 4L32 16L20 22L12 17Z" />
          <path d="M28 4L44 7L42 18L32 16Z" />
          <path d="M20 22L32 16L42 18L46 30L30 36L20 31Z" />
        </g>
      );
    case "lineas":
      return <polyline className="tb-sil-linea" points="4,30 18,20 32,24 46,10 60,13" />;
    case "dispersion":
      return [[12, 28], [20, 22], [28, 25], [34, 15], [44, 17], [52, 9]].map(([x, y]) => <circle key={x} className="tb-sil-barra" cx={x} cy={y} r="3" />);
    case "radar":
      return <path className="tb-sil-mapa" d="M32 4L48 14L44 32L22 33L15 16Z" />;
    case "mapa_calor":
      return [0, 1, 2].map((f) => [0, 1, 2, 3].map((c) => <rect key={`${f}${c}`} className={`tb-sil-tramo is-${((f + c) % 3) + 1}`} x={3 + c * 15} y={3 + f * 12} width="13.5" height="10.5" rx="1.4" />));
    case "tabla":
      return [4, 13, 22, 31].map((y) => <path key={y} className="tb-sil-linea" d={`M4 ${y}H60`} />);
    default:
      return [fila(3, 34), fila(13, 46), fila(23, 18), fila(33, 27, 5)];
  }
}

export function Silueta({ tipo }: { tipo: TipoBloque }) {
  return (
    <svg className="tb-esc-silueta" viewBox="0 0 64 40" aria-hidden="true" focusable="false">
      {dibujo(tipo)}
    </svg>
  );
}
