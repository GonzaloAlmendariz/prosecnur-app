// Glifos de los graficadores de indicadores (F3.4, ADR 0153 §5), en el lienzo de 160 × 100 de glifosGrafico.tsx y con
// sus mismas clases de tono (glifoGrafico.css). Archivo propio para no hacer crecer el de los demás tipos; se mezcla en
// GLIFOS con una línea.

import type { OpcionesGlifo } from "./glifosGrafico";

const caja = (x: number, y: number, w: number, h: number) => ({ x, y, width: w, height: h });

/** Barras de indicadores: una barra horizontal por indicador sobre su escala con tope (la guía punteada del 100). */
function BarrasIndicadores(o?: OpcionesGlifo): JSX.Element {
  const largos = [76, 62, 50, 34];
  const tope = 136;
  return (
    <>
      <path d={`M${tope} 12V86`} className="pulso-glifo__rejilla" strokeDasharray="2 2" />
      {largos.map((w, i) => {
        const y = 16 + i * 18;
        const tono = o?.mayor !== false && i === 0 ? "p" : "a";
        return (
          <g key={i}>
            <rect {...caja(12, y + 3.5, 24, 3)} rx={1.5} className="pulso-glifo__rotulo" />
            <rect {...caja(42, y, w, 10)} rx={1.5} className={`pulso-glifo__${tono}`} />
            {!o?.sinCifras && <rect {...caja(42 + w + 4, y + 3.25, 12, 3.5)} rx={1.75} className="pulso-glifo__valor" />}
          </g>
        );
      })}
      <path d="M40 12V86" className="pulso-glifo__eje" />
    </>
  );
}

export const GLIFOS_INDICADORES: Readonly<Record<string, (o?: OpcionesGlifo) => JSX.Element>> = {
  p_barras_indicadores: BarrasIndicadores,
};
