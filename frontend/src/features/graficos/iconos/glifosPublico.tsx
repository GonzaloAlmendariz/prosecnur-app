// Glifos de los gráficos por público y por opción (graficos_nuevos_plan.R), en el lienzo de 160 × 100 y con las clases de
// tono de glifosGrafico.tsx. Se mezclan en GLIFOS con una línea.

import type { OpcionesGlifo } from "./glifosGrafico";

type Tono = "p" | "a" | "e1" | "e2" | "e3" | "e4" | "n" | "r" | "v";
type Dibujo = (o?: OpcionesGlifo) => JSX.Element;

const B = (x: number, y: number, width: number, height: number, t: Tono, rx = 1.5) => <rect key={`${x}-${y}`} x={x} y={y} width={width} height={height} rx={rx} className={`pulso-glifo__${t}`} />;
const Rot = (x: number, y: number, w: number) => <rect key={`r${x}-${y}`} x={x} y={y} width={w} height={3} rx={1.5} className="pulso-glifo__rotulo" />;
const Val = (x: number, y: number, w = 9) => <rect key={`v${x}-${y}`} x={x} y={y} width={w} height={3.5} rx={1.75} className="pulso-glifo__valor" />;
const Guia = (d: string) => <path key={d} d={d} className="pulso-glifo__rejilla" />;

/** Opciones a la izquierda y una columna de barras por público. */
const opcionesPublico: Dibujo = (o) => {
  const filas = [[26, 20, 24], [20, 23, 14], [12, 9, 17], [6, 12, 8]];
  return (
    <>
      {[46, 84, 122].map((x) => Rot(x, 11, 16))}
      {filas.map((f, i) => (
        <g key={i}>
          {Rot(12, 25.5 + i * 18, i % 2 ? 20 : 26)}
          {f.map((w, j) => <g key={j}>{B(46 + j * 38, 22 + i * 18, w, 10, i === 0 ? "p" : "a")}{!o?.sinCifras && w < 22 && Val(48 + j * 38 + w, 25.25 + i * 18, 8)}</g>)}
        </g>
      ))}
    </>
  );
};

/** Las barras de cada tipo con el nombre del tipo y una llave a su izquierda. */
const opcionesTipo: Dibujo = (o) => (
  <>
    {[[14, 3], [60, 2]].map(([y, n]) => (
      <g key={y}>
        {Rot(8, y + n * 7 - 4, 22)}
        <path d={`M36 ${y}V${y + n * 14 - 4}`} className="pulso-glifo__eje" />
      </g>
    ))}
    {[[14, 78], [28, 58], [42, 26], [60, 66], [74, 40]].map(([y, w], i) => (
      <g key={y}>{Rot(42, y + 3.5, 18)}{B(66, y, w, 10, i < 3 ? "p" : "a")}{!o?.sinCifras && Val(70 + w, y + 3.25)}</g>
    ))}
  </>
);

/** Una barra de 100 % por público, partida por tipo de respuesta. */
const tiposRespuesta: Dibujo = () => (
  <>
    {[[40, 34, 26, 14], [52, 24, 22, 16], [30, 40, 24, 20]].map((f, i) => {
      let x = 38;
      return (
        <g key={i}>
          {Rot(10, 21 + i * 22, 22)}
          {f.map((w, j) => { const r = B(x, 15 + i * 22, w - 1, 15, (["e1", "e2", "e3", "n"] as const)[j], 1); x += w; return r; })}
        </g>
      );
    })}
    {[0, 1, 2, 3].map((j) => <g key={j}>{B(38 + j * 28, 84, 5, 5, (["e1", "e2", "e3", "n"] as const)[j], 1)}{Rot(45 + j * 28, 85, 14)}</g>)}
  </>
);

/** Barras de largo distinto, cada una partida por frecuencia, con el total a la derecha. */
const opcionFrecuencia: Dibujo = (o) => (
  <>
    {[[44, 26, 18], [30, 22, 16], [20, 16, 12], [10, 10, 8]].map((f, i) => {
      let x = 40;
      return (
        <g key={i}>
          {Rot(10, 18.5 + i * 18, 22)}
          {f.map((w, j) => { const r = B(x, 14 + i * 18, w - 0.8, 12, (["e1", "e2", "e3"] as const)[j], 1); x += w; return r; })}
          {!o?.sinCifras && Val(138, 18.25 + i * 18, 12)}
        </g>
      );
    })}
  </>
);

/** Tabla de puestos: los tres primeros de cada público en color. */
const puestos: Dibujo = (o) => (
  <>
    {[56, 90, 124].map((x) => Rot(x, 10, 20))}
    {[[1, 1, 2], [2, 3, 1], [3, 2, 4], [4, 4, 3]].map((f, i) => (
      <g key={i}>
        {Rot(10, 26 + i * 18, i % 2 ? 26 : 34)}
        {f.map((p, j) => (
          <g key={j}>
            {B(52 + j * 34, 20 + i * 18, 31, 15, p > 3 ? "e4" : (["e1", "e2", "e3"] as const)[p - 1], 1)}
            {!o?.sinCifras && p > 3 && Val(62 + j * 34, 25.75 + i * 18, 11)}
          </g>
        ))}
      </g>
    ))}
  </>
);

/** Celdas a dos colores según la distancia con el total, que va arriba. */
const diferenciasTotal: Dibujo = (o) => {
  const tono: Readonly<Record<string, Tono>> = { a: "p", b: "e3", c: "e4", d: "r" };
  return (
    <>
      {Rot(10, 15, 20)}
      {!o?.sinCifras && [50, 77, 104, 131].map((x) => Val(x, 14.75, 12))}
      {Guia("M10 24H152")}
      {["acbd", "bdca", "cacb"].map((f, i) => (
        <g key={f}>{Rot(10, 36 + i * 21, 26)}{[...f].map((k, j) => B(44 + j * 27, 29 + i * 21, 25, 18, tono[k], 1))}</g>
      ))}
    </>
  );
};

/** La pregunta contra sí misma: la diagonal vacía. */
const opcionesJuntas: Dibujo = () => (
  <>
    {[0, 1, 2, 3].map((j) => Rot(48 + j * 26, 9, 16))}
    {[0, 1, 2, 3].map((i) => (
      <g key={i}>
        {Rot(10, 25 + i * 19, 24)}
        {[0, 1, 2, 3].map((j) => i === j
          ? <rect key={j} x={44 + j * 26} y={18 + i * 19} width={24} height={17} rx={1} className="pulso-glifo__contorno" />
          : B(44 + j * 26, 18 + i * 19, 24, 17, (["e1", "e2", "e3", "e4"] as const)[(i * 2 + j * 3) % 4], 1))}
      </g>
    ))}
  </>
);

/** Una barra por público, reunidos en estamentos, con sus casos. */
const casosPublico: Dibujo = (o) => (
  <>
    {[[16, 88], [30, 42], [52, 60], [66, 34], [80, 20]].map(([y, w], i) => (
      <g key={y}>{Rot(10, y + 3.5, 24)}{B(42, y, w, 10, i === 0 ? "p" : "a")}{!o?.sinCifras && Val(46 + w, y + 3.25, 14)}</g>
    ))}
    {Guia("M10 46H152")}
  </>
);

export const GLIFOS_PUBLICO: Readonly<Record<string, Dibujo>> = {
  p_opciones_publico: opcionesPublico,
  p_opciones_tipo: opcionesTipo,
  p_tipos_respuesta: tiposRespuesta,
  p_opcion_frecuencia: opcionFrecuencia,
  p_puestos: puestos,
  p_diferencias_total: diferenciasTotal,
  p_opciones_juntas: opcionesJuntas,
  p_casos_publico: casosPublico,
};
