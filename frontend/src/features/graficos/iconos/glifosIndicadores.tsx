import type { JSX } from "react";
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

/**
 * Tabla de indicadores: una fila por indicador, la columna Total separada por un filete y una columna por grupo; con
 * letras de significancia, una marca chica junto a algunas cifras de los grupos (nunca en el Total).
 */
function TablaIndicadores(o?: OpcionesGlifo): JSX.Element {
  const filas = [34, 50, 66, 82];
  const columnas = [82, 106, 130];
  const letras = o?.significancia !== false;
  return (
    <>
      <rect {...caja(12, 12, 136, 78)} rx={3} className="pulso-glifo__contorno" />
      <rect {...caja(16, 17, 30, 3)} rx={1.5} className="pulso-glifo__rotulo" />
      {columnas.map((x) => <rect key={x} {...caja(x - 6, 17, 12, 3)} rx={1.5} className="pulso-glifo__rotulo" />)}
      <path d="M12 26H148" className="pulso-glifo__eje" />
      <path d="M72 12V90" className="pulso-glifo__rejilla" />
      <path d="M94 12V90" className="pulso-glifo__rejilla" strokeDasharray="2 2" />
      {filas.map((y, i) => (
        <g key={y}>
          <rect {...caja(16, y - 1.75, 30 + (i % 2) * 10, 3.5)} rx={1.75} className="pulso-glifo__rotulo" />
          {!o?.sinCifras && <rect {...caja(columnas[0] - 6, y - 1.75, 12, 3.5)} rx={1.75} className="pulso-glifo__p" />}
          {!o?.sinCifras && columnas.slice(1).map((x, j) => (
            <g key={x}>
              <rect {...caja(x - 6, y - 1.75, 12, 3.5)} rx={1.75} className="pulso-glifo__valor" />
              {letras && (i + j) % 3 === 0 && <rect {...caja(x + 8, y - 3, 3, 3)} rx={0.5} className="pulso-glifo__a" />}
            </g>
          ))}
        </g>
      ))}
    </>
  );
}

/**
 * Cuadrantes de indicadores: las líneas del total cruzan el área y cada grupo es un punto con su rótulo; el cuadrante
 * destacado lleva fondo. Distinto de la matriz de preguntas: rótulo junto a cada punto y la marca del total en cada línea.
 */
function CuadrantesIndicadores(o?: OpcionesGlifo): JSX.Element {
  const puntos: ReadonlyArray<readonly [number, number]> = [[46, 30], [112, 34], [64, 70], [124, 66], [96, 82]];
  const destacado = o?.destacado ?? "arriba_izq";
  return (
    <>
      {destacado !== "ninguno" && (
        <rect {...caja(destacado.endsWith("der") ? 84 : 16, destacado.startsWith("abajo") ? 52 : 12, 68, 40)} rx={2} className="pulso-glifo__area-a" />
      )}
      <path d="M84 12V92M16 52H152" className="pulso-glifo__eje" strokeDasharray="3 2" />
      <rect {...caja(86, 14, 14, 3)} rx={1.5} className="pulso-glifo__rotulo" />
      <rect {...caja(136, 54, 14, 3)} rx={1.5} className="pulso-glifo__rotulo" />
      {puntos.map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r={3.5} className="pulso-glifo__p" />
          {!o?.sinCifras && <rect {...caja(x + 6, y - 1.5, 16, 3)} rx={1.5} className="pulso-glifo__rotulo" />}
        </g>
      ))}
    </>
  );
}

export const GLIFOS_INDICADORES: Readonly<Record<string, (o?: OpcionesGlifo) => JSX.Element>> = {
  p_barras_indicadores: BarrasIndicadores,
  p_tabla_indicadores: TablaIndicadores,
  p_cuadrantes_indicadores: CuadrantesIndicadores,
};
