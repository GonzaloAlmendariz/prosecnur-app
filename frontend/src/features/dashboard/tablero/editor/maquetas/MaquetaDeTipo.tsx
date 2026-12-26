/**
 * Maqueta de un tipo de bloque: un pictograma dibujado para ese tipo, no el bloque
 * real encogido. La usan la galería "Tipo de gráfico" del inspector y la pestaña
 * Bloques de la biblioteca, y sirve donde haga falta nombrar un tipo con su forma.
 *
 * Cada maqueta es un SVG dibujado sobre 96 por 60 que se lee entre 60 y 90 px de ancho: pocas
 * piezas, gruesas y sin letra menuda. No lleva cifras del estudio. Los colores son
 * los de datos de la casa y llegan por variables (`maquetas.css`), así el estado
 * `apagada` (un tipo que no sirve para la pregunta) cambia la paleta sin tocar el dibujo.
 *
 * Archivo sin dependencias de la app: solo el tipo del modelo.
 */

import type { ReactNode } from "react";
import type { TipoBloque } from "../../modelo/tipos";
import "./maquetas.css";

export type EstadoDeMaqueta = "disponible" | "elegida" | "apagada";

const A = "var(--mq-a)";
const B = "var(--mq-b)";
const C = "var(--mq-c)";
const TINTA = "var(--mq-tinta)";
const LINEA = "var(--mq-linea)";
const ESCALA = ["var(--mq-escala-1)", "var(--mq-escala-2)", "var(--mq-escala-3)", "var(--mq-escala-4)"] as const;
const CAT_2 = "var(--mq-cat-2)";
const CAT_3 = "var(--mq-cat-3)";

type Caja = { x: number; y: number; w: number; h: number; tono: string; r?: number };

const caja = ({ x, y, w, h, tono, r = 2 }: Caja, clave: string | number) => (
  <rect key={clave} x={x} y={y} width={w} height={h} rx={r} style={{ fill: tono }} />
);

/** Renglón de texto: una barra fina y redonda. */
const renglon = (x: number, y: number, w: number, clave: string | number, tono = LINEA, h = 4) => caja({ x, y, w, h, tono, r: h / 2 }, clave);

/** Barra apilada al 100 %: reparte `ancho` entre las partes. */
function apilada(x: number, y: number, ancho: number, alto: number, partes: readonly (readonly [number, string])[], clave: string) {
  const total = partes.reduce((s, [p]) => s + p, 0);
  let desde = x;
  return partes.map(([p, tono], i) => {
    const w = (ancho * p) / total;
    const pieza = <rect key={`${clave}-${i}`} x={desde} y={y} width={Math.max(0, w - 1)} height={alto} rx={1.5} style={{ fill: tono }} />;
    desde += w;
    return pieza;
  });
}

const numero = (x: number, y: number, texto: string, tamano: number, clave: string, tono = TINTA) => (
  <text key={clave} x={x} y={y} style={{ fill: tono, fontSize: tamano, fontWeight: 700, letterSpacing: "-0.02em" }}>
    {texto}
  </text>
);

const AREAS = [
  "M10 14 L34 8 L42 24 L24 34 L8 28 Z",
  "M34 8 L62 6 L66 22 L42 24 Z",
  "M62 6 L88 14 L84 32 L66 22 Z",
  "M24 34 L42 24 L66 22 L84 32 L70 52 L36 54 Z",
] as const;

function dibujo(tipo: TipoBloque): ReactNode {
  switch (tipo) {
    case "histograma":
      return [10, 22, 34, 26, 16, 8].map((h, i) => caja({ x: 14 + i * 12, y: 52 - h * 1.2, w: 11, h: h * 1.2, tono: A, r: 1 }, `h${i}`));
    case "barras":
      return [54, 40, 26, 14].map((w, i) => [renglon(8, 11.5 + i * 12, 16, `r${i}`), caja({ x: 30, y: 9 + i * 12, w, h: 8, tono: A }, `b${i}`)]);
    case "multiple":
      return [70, 54, 40, 28, 16].map((w, i) => [caja({ x: 8, y: 7 + i * 10, w: 80, h: 6, tono: C, r: 3 }, `p${i}`), caja({ x: 8, y: 7 + i * 10, w, h: 6, tono: A, r: 3 }, `b${i}`)]);
    case "ranking":
      return [66, 50, 36, 22].map((w, i) => [
        <circle key={`n${i}`} cx={12} cy={13 + i * 12} r={4} style={{ fill: i === 0 ? TINTA : LINEA }} />,
        caja({ x: 22, y: 9 + i * 12, w, h: 8, tono: i === 0 ? A : B }, `b${i}`),
      ]);
    case "escala":
      return [
        [10, 18, 30, 22],
        [8, 14, 28, 30],
        [16, 22, 26, 16],
      ].map((partes, i) => apilada(8, 10 + i * 15, 80, 10, partes.map((p, k) => [p, ESCALA[k]] as const), `e${i}`));
    case "cruce":
      return [
        [46, 34, 20],
        [30, 38, 32],
        [22, 30, 48],
      ].map((partes, i) => [renglon(8, 13 + i * 15, 14, `r${i}`), ...apilada(28, 10 + i * 15, 60, 10, partes.map((p, k) => [p, [TINTA, A, B][k]] as const), `c${i}`)]);
    case "dona":
      return (
        <g transform="rotate(-90 48 30)" style={{ fill: "none" }} strokeWidth={10}>
          <circle cx={48} cy={30} r={17} pathLength={100} strokeDasharray="45 55" style={{ stroke: TINTA }} />
          <circle cx={48} cy={30} r={17} pathLength={100} strokeDasharray="30 70" strokeDashoffset={-46.5} style={{ stroke: CAT_2 }} />
          <circle cx={48} cy={30} r={17} pathLength={100} strokeDasharray="20.5 79.5" strokeDashoffset={-78} style={{ stroke: CAT_3 }} />
        </g>
      );
    case "cifra":
      return [numero(10, 34, "63 %", 26, "n"), caja({ x: 10, y: 41, w: 40, h: 3, tono: A, r: 1.5 }, "s"), renglon(10, 49, 58, "r")];
    case "fila_cifras":
      return [0, 1, 2].map((i) => [
        numero(8 + i * 29, 30, ["48", "63", "12"][i], 17, `n${i}`),
        renglon(8 + i * 29, 37, 18, `r${i}`),
        i > 0 ? <line key={`d${i}`} x1={3 + i * 29} y1={14} x2={3 + i * 29} y2={44} style={{ stroke: LINEA }} /> : null,
      ]);
    case "hallazgo":
      return [numero(10, 26, "7 de 10", 15, "n", A), renglon(10, 34, 76, "r1"), renglon(10, 42, 68, "r2"), renglon(10, 50, 40, "r3")];
    case "tabla":
      return [
        caja({ x: 8, y: 7, w: 80, h: 10, tono: C }, "cab"),
        ...[0, 1, 2, 3].map((i) => [
          renglon(12, 23 + i * 9, 30 - (i % 2) * 6, `a${i}`),
          renglon(58, 23 + i * 9, 10, `b${i}`, B),
          renglon(74, 23 + i * 9, 10, `c${i}`, B),
        ]),
      ];
    case "mapa_calor": {
      const tonos = [C, B, A, TINTA];
      const celdas = [
        [2, 3, 1, 0],
        [1, 2, 3, 2],
        [0, 1, 2, 3],
      ];
      return celdas.map((fila, j) => [renglon(8, 14 + j * 15, 14, `r${j}`), ...fila.map((t, i) => caja({ x: 28 + i * 15, y: 9 + j * 15, w: 13, h: 13, tono: tonos[t] }, `c${j}-${i}`))]);
    }
    case "radar":
      return [
        <polygon key="f" points="48,6 73,24 63,53 33,53 23,24" style={{ fill: "none", stroke: LINEA }} />,
        <polygon key="m" points="48,18 61,27.5 56,43 40,43 35,27.5" style={{ fill: "none", stroke: LINEA }} />,
        <polygon key="v" points="48,10 67,26 58,46 38,49 30,26" style={{ fill: A, fillOpacity: 0.22, stroke: A, strokeWidth: 2, strokeLinejoin: "round" }} />,
      ];
    case "lineas":
      return [
        <line key="eje" x1={8} y1={52} x2={88} y2={52} style={{ stroke: LINEA }} />,
        <polyline key="b" points="10,44 30,40 50,34 70,36 86,28" style={{ fill: "none", stroke: B, strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" }} />,
        <polyline key="a" points="10,36 30,24 50,28 70,14 86,10" style={{ fill: "none", stroke: A, strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" }} />,
        ...[
          [10, 36],
          [30, 24],
          [50, 28],
          [70, 14],
          [86, 10],
        ].map(([x, y]) => <circle key={`p${x}`} cx={x} cy={y} r={2.6} style={{ fill: A }} />),
      ];
    case "dispersion":
      return [
        <polyline key="eje" points="10,6 10,52 88,52" style={{ fill: "none", stroke: LINEA }} />,
        ...[
          [22, 42, B],
          [30, 34, A],
          [40, 38, B],
          [46, 26, A],
          [56, 30, A],
          [64, 18, A],
          [74, 22, B],
          [80, 10, A],
        ].map(([x, y, tono]) => <circle key={`p${x}`} cx={x as number} cy={y as number} r={3.2} style={{ fill: tono as string }} />),
      ];
    case "mapa_cobertura":
      return [
        ...AREAS.map((d, i) => <path key={`a${i}`} d={d} style={{ fill: C, stroke: "var(--mq-fondo)", strokeWidth: 1.5, strokeLinejoin: "round" }} />),
        <circle key="c1" cx={24} cy={21} r={5} style={{ fill: A }} />,
        <circle key="c2" cx={53} cy={15} r={3.5} style={{ fill: A }} />,
        <circle key="c3" cx={76} cy={21} r={4} style={{ fill: A }} />,
        <circle key="c4" cx={54} cy={39} r={8} style={{ fill: A }} />,
      ];
    case "mapa_resultado":
      return AREAS.map((d, i) => <path key={`a${i}`} d={d} style={{ fill: [B, C, A, TINTA][i], stroke: "var(--mq-fondo)", strokeWidth: 1.5, strokeLinejoin: "round" }} />);
    case "areas":
      return [62, 48, 34, 20].map((w, i) => [caja({ x: 8, y: 8 + i * 12, w: 9, h: 9, tono: [TINTA, A, B, C][i], r: 2.5 }, `s${i}`), caja({ x: 24, y: 9.5 + i * 12, w, h: 6, tono: A, r: 3 }, `b${i}`)]);
    case "texto":
      return [renglon(8, 9, 46, "t", TINTA, 6), renglon(8, 23, 80, "r1"), renglon(8, 32, 74, "r2"), renglon(8, 41, 78, "r3"), renglon(8, 50, 42, "r4")];
    case "ficha_tecnica":
      return [0, 1, 2, 3].map((i) => [
        renglon(8, 10 + i * 12, 22, `a${i}`, B),
        renglon(38, 10 + i * 12, [50, 36, 44, 28][i], `b${i}`),
        i < 3 ? <line key={`l${i}`} x1={8} y1={18 + i * 12} x2={88} y2={18 + i * 12} style={{ stroke: C }} /> : null,
      ]);
    case "imagen":
      return [
        caja({ x: 14, y: 8, w: 68, h: 44, tono: C, r: 4 }, "m"),
        <circle key="sol" cx={32} cy={22} r={5} style={{ fill: B }} />,
        <path key="monte" d="M14 48 L36 30 L48 40 L60 26 L82 46 L82 48 Q82 52 78 52 L18 52 Q14 52 14 48 Z" style={{ fill: A }} />,
      ];
    case "corte":
      return [
        caja({ x: 6, y: 22, w: 30, h: 16, tono: A, r: 8 }, "c1"),
        caja({ x: 40, y: 22, w: 24, h: 16, tono: C, r: 8 }, "c2"),
        caja({ x: 68, y: 22, w: 22, h: 16, tono: C, r: 8 }, "c3"),
        renglon(13, 28, 16, "t1", "var(--mq-fondo)"),
        renglon(46, 28, 12, "t2", B),
        renglon(73, 28, 12, "t3", B),
      ];
    case "comparar":
      return [
        caja({ x: 8, y: 14, w: 60, h: 10, tono: A, r: 3 }, "a"),
        caja({ x: 8, y: 36, w: 42, h: 10, tono: C, r: 3 }, "b"),
        <line key="total" x1={56} y1={8} x2={56} y2={52} style={{ stroke: TINTA, strokeWidth: 2, strokeDasharray: "3 3" }} />,
      ];
    default:
      return null;
  }
}

/** Título de sección: un título, su línea de apoyo y la línea fina que cruza la página. */
const dibujoDeSeccion = (): ReactNode => [
  renglon(8, 22, 44, "t", TINTA, 7),
  renglon(8, 34, 62, "a"),
  <line key="l" x1={8} y1={46} x2={88} y2={46} style={{ stroke: LINEA, strokeWidth: 1.5 }} />,
];

export type MaquetaDeTipoProps = {
  tipo: TipoBloque;
  /** Un texto con estilo de sección se dibuja como tal (`modelo/estiloDeBloque.ts`). */
  variante?: "seccion";
  /** `apagada`: el tipo no sirve para la pregunta; se dibuja sin color. */
  estado?: EstadoDeMaqueta;
  className?: string;
};

export function MaquetaDeTipo({ tipo, variante, estado = "disponible", className }: MaquetaDeTipoProps) {
  return (
    <span className={["tablero-maqueta", className].filter(Boolean).join(" ")} data-tipo={tipo} data-estado={estado} aria-hidden="true">
      <svg viewBox="4 3 88 54" focusable="false" preserveAspectRatio="xMidYMid meet">
        {variante === "seccion" ? dibujoDeSeccion() : dibujo(tipo)}
      </svg>
    </span>
  );
}

/** Tipos con maqueta propia (los demás no dibujan nada): lo usa el test que exige una por tipo del catálogo. */
export function tieneMaqueta(tipo: TipoBloque): boolean {
  return dibujo(tipo) !== null;
}
