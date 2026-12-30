// El dibujo de cada opción de los ajustes que cambian la forma del gráfico: se elige mirando el resultado y no
// traduciendo un rótulo. Lienzo de 60 x 32; los tonos son clases (opcionesDibujadas.css). Una opción sin dibujo deja su
// control de siempre (opcionesConDibujo.ts).

import type { ReactNode } from "react";

type Tono = 1 | 2 | 3 | "n" | "t" | "v" | "c";
const R = (x: number, y: number, w: number, h: number, t: Tono, rx = 1) => <rect key={`${x}-${y}-${w}-${t}`} x={x} y={y} width={w} height={h} rx={rx} className={`od-${t}`} />;
const P = (x: number, y: number, t: Tono, r = 2.4) => <circle key={`${x}-${y}-${t}`} cx={x} cy={y} r={r} className={`od-${t}`} />;
const L = (d: string, c: "eje" | "linea" | "linea-2" | "guia" = "eje") => <path key={d} d={d} className={`od-${c}`} />;
const poligono = (d: string, c: 1 | 2) => <path key={d} d={d} className={`od-area-${c}`} />;

/** Barras horizontales con esos largos. */
const barras = (largos: readonly number[], t: (i: number) => Tono = () => 1) => largos.map((w, i) => R(4, 3 + i * 7, w, 4.6, t(i)));
/** Barras apiladas en tres tonos: `x` donde empieza y `w` cuánto mide. */
const apilada = (x: number, y: number, w: number, partes: readonly number[], h = 5) => {
  let a = x;
  return partes.map((p, i) => { const r = R(a, y, (w * p) / 100 - 0.6, h, (3 - (i % 3)) as Tono); a += (w * p) / 100; return r; });
};
const MEZCLA = [[25, 40, 35], [15, 45, 40], [35, 30, 35]] as const;
const mapa = "M8 5 L18 3 L24 8 L20 15 L26 22 L20 29 L10 26 L6 15 Z";

const MAYOR = barras([50, 38, 26, 14]);
const MENOR = barras([14, 26, 38, 50]);
const LISTA = barras([30, 50, 16, 38]);
const MARCO = L("M6 2 H54 V30 H6 Z");
const EJES = [MARCO, L("M30 2 V30 M6 16 H54", "guia")];
const cuadrante = (x: number, y: number) => <>{R(x, y, 24, 14, 3, 0)}{EJES}{P(16, 8, 2)}{P(42, 9, 2)}{P(22, 24, 2)}{P(46, 25, 2)}</>;
const radar = (c: 1 | 2 = 1) => <>{L("M30 2 L45 12 L39 29 H21 L15 12 Z")}{poligono("M30 7 L40 13 L36 24 H24 L21 14 Z", c)}</>;
const rango = (a: number, b: number) => <>{[6, 16, 26].map((y, i) => <g key={y}>{L(`M4 ${y} H56`, "guia")}{R(a + i * 2, y - 2, b - a - i * 3, 4, 2, 2)}{P((a + b) / 2 + i, y, 1)}</g>)}</>;
const calor = (t: readonly Tono[]) => t.map((x, i) => R(8 + (i % 4) * 11.5, 3 + Math.floor(i / 4) * 9.2, 10.5, 8.2, x));
const ranking = (extra: ReactNode, tono: Tono = 1) => <>{[4, 13, 22].map((y, i) => <g key={y}>{P(8, y + 3, i < 2 ? tono : 3, 3)}{R(15, y, 36 - i * 9, 5.5, 3)}</g>)}{extra}</>;

const ORDEN: Readonly<Record<string, ReactNode>> = {
  mayor: MAYOR, mayor_menor: MAYOR, frecuencia: MAYOR, menor: MENOR, menor_mayor: MENOR, declarado: LISTA, instrumento: LISTA, manual: LISTA,
  top_two_box: <>{[3, 13, 23].map((y, i) => [R(4, y, 12 + i * 8, 6, 3), R(16.6 + i * 8, y, 39 - i * 8, 6, 1)])}</>,
  sin_informacion: <>{[3, 13, 23].map((y, i) => [R(4, y, 34, 6, 1), R(42, y, 14 - i * 4, 6, "n")])}</>,
  brecha: <>{[[8, 52], [16, 46], [26, 38]].map(([a, b], i) => <g key={a}>{L(`M${a} ${6 + i * 10} H${b}`)}{P(a, 6 + i * 10, 1)}{P(b, 6 + i * 10, 2)}</g>)}</>,
  valor: <>{[[46, 30], [36, 52], [22, 12]].map(([a, b], i) => <g key={a}>{L(`M${a} ${6 + i * 10} H${b}`)}{P(b, 6 + i * 10, 3)}{P(a, 6 + i * 10, 1)}</g>)}</>,
};
const DISPERSA = <>{[[12, 34], [30, 52], [18, 26]].map(([a, b], i) => <g key={a}>{L(`M${a} ${6 + i * 10} H${b}`)}{P(a, 6 + i * 10, 1)}{P(b, 6 + i * 10, 2)}</g>)}</>;
const DESTACADO: Readonly<Record<string, ReactNode>> = {
  arriba_izq: cuadrante(6, 2), arriba_der: cuadrante(30, 2), abajo_izq: cuadrante(6, 16), abajo_der: cuadrante(30, 16),
  ninguno: <>{EJES}{P(16, 8, 2)}{P(42, 9, 2)}{P(22, 24, 2)}{P(46, 25, 2)}</>,
};

/** Por argumento y opción; `p_tipo.arg` cuando el mismo argumento se dibuja distinto en ese tipo. */
const DIBUJOS: Readonly<Record<string, Readonly<Record<string, ReactNode>>>> = {
  orden: ORDEN,
  orden_barras: ORDEN,
  "p_dumbbell.orden": { ...ORDEN, declarado: DISPERSA },
  orden_por: {
    primero: <>{[4, 14, 24].map((y, i) => [R(4, y, 24 - i * 6, 5, 1), R(33, y, [12, 22, 8][i], 5, 3)])}</>,
    promedio: <>{[4, 14, 24].map((y, i) => [R(4, y, [22, 24, 9][i], 5, 2), R(33, y, [22, 14, 12][i], 5, 2)])}</>,
  },
  premisa_posicion: {
    auto: <>{[2, 18].map((y, i) => [R(0, y + 5, 14, 2.4, "t"), ...apilada(18, y + 3, 42, MEZCLA[i], 6)])}</>,
    arriba: <>{[2, 18].map((y, i) => [R(0, y, 28, 2.4, "t"), ...apilada(0, y + 5, 60, MEZCLA[i], 6)])}</>,
    izquierda: <>{[3, 13, 23].map((y, i) => [R(0, y + 1.6, 16, 2.4, "t"), ...apilada(20, y, 40, MEZCLA[i], 6)])}</>,
  },
  ancho_tema: {
    auto: <>{[3, 13, 23].map((y, i) => [R(0, y + 1.6, 16, 2.4, "t"), ...apilada(20, y, 40, MEZCLA[i], 6)])}</>,
    ancho: <>{[3, 13, 23].map((y, i) => [R(0, y + 1.6, 27, 2.4, "t"), ...apilada(31, y, 29, MEZCLA[i], 6)])}</>,
    angosto: <>{[3, 13, 23].map((y, i) => [R(0, y + 1.6, 9, 2.4, "t"), ...apilada(13, y, 47, MEZCLA[i], 6)])}</>,
  },
  barra_extra: {
    top2box: <>{[3, 13, 23].map((y, i) => [...apilada(0, y, 46, MEZCLA[i], 6), R(51, y + 1.6, 9, 2.8, "v")])}</>,
    bottom2box: <>{[3, 13, 23].map((y, i) => [...apilada(0, y, 46, MEZCLA[i], 6), R(51, y + 1.6, 9, 2.8, "c")])}</>,
    conteos: <>{[3, 13, 23].map((y, i) => [...apilada(0, y, 46, MEZCLA[i], 6), R(51, y + 1.6, 7, 2.8, "t")])}</>,
  },
  forma_dibujo: {
    barras: <>{[4, 14, 24].map((y, i) => R(4, y, [28, 48, 18][i], 6, 1))}</>,
    lista: <>{[4, 14, 24].map((y, i) => R(4, y, [48, 32, 18][i], 6, 1))}</>,
    puntos: <>{L("M4 7 H48 M4 17 H34 M4 27 H20")}{[[48, 7], [34, 17], [20, 27]].map(([x, y]) => <circle key={y} cx={x} cy={y} r={3.4} className="od-1" />)}</>,
  },
  dibujo: {
    barras: <>{[4, 14, 24].map((y, i) => R(4, y, [48, 32, 18][i], 6, 1))}</>,
    puntos: <>{L("M4 7 H48 M4 17 H34 M4 27 H20")}{[[48, 7], [34, 17], [20, 27]].map(([x, y]) => <circle key={y} cx={x} cy={y} r={3.4} className="od-1" />)}</>,
  },
  series_en: {
    auto: <>{[2, 19].map((y, i) => [R(18, y, [38, 22][i], 5, 1), R(18, y + 6, [28, 32][i], 5, 2), R(2, y + 4, 12, 2.4, "t")])}</>,
    grupos: <>{[2, 19].map((y, i) => [R(18, y, [38, 22][i], 5, 1), R(18, y + 6, [28, 32][i], 5, 2), R(2, y + 4, 12, 2.4, "t")])}</>,
    columnas: <>{[4, 14, 24].map((y, i) => [R(1, y + 1.8, 11, 2.4, "t"), R(16, y, [18, 12, 7][i], 6, 1), R(39, y, [12, 19, 9][i], 6, 2)])}</>,
  },
  rotulo_niveles: {
    auto: <>{[4, 19].map((y, i) => [R(2, y, 14, 3, "t"), R(2, y + 5, 22, 2, "n"), R(29, y, [28, 16][i], 8, 1)])}</>,
    si: <>{[4, 19].map((y, i) => [R(2, y, 14, 3, "t"), R(2, y + 5, 22, 2, "n"), R(29, y, [28, 16][i], 8, 1)])}</>,
    no: <>{[4, 19].map((y, i) => [R(2, y + 2.5, 23, 3, "t"), R(29, y, [28, 16][i], 8, 1)])}</>,
  },
  referencia_barra: {
    "": <>{[4, 14, 24].map((y, i) => R(4, y, [44, 30, 18][i], 5, 1))}</>,
    pista: <>{[4, 14, 24].map((y, i) => [R(4, y, 52, 5, "n"), R(4, y, [44, 30, 18][i], 5, 1)])}</>,
    eje: <>{[2, 10, 18].map((y, i) => R(4, y, [44, 30, 18][i], 5, 1))}{L("M4 27 H56 M4 27 V30 M21 27 V30 M39 27 V30 M56 27 V30")}</>,
  },
  orientacion: {
    horizontal: <>{R(4, 6, 46, 7, 1)}{R(4, 18, 26, 7, 2)}</>,
    vertical: <>{R(15, 4, 11, 26, 1)}{R(33, 14, 11, 16, 2)}</>,
  },
  direccion_barras: {
    auto: <>{R(4, 6, 24, 5, 1)}{R(4, 14, 15, 5, 2)}{R(36, 6, 8, 22, 1)}{R(48, 14, 8, 14, 2)}</>,
    columnas: <>{R(8, 14, 10, 16, 2)}{R(25, 4, 10, 26, 1)}{R(42, 10, 10, 20, 2)}</>,
    barras: <>{[4, 14, 24].map((y, i) => R(4, y, [44, 30, 18][i], 5, 1))}</>,
  },
  direccion_escala: {
    auto: <>{[4, 14, 24].map((y, i) => [R(30 - [16, 10, 20][i], y, [16, 10, 20][i], 5, 2), R(30.6, y, [22, 26, 14][i], 5, 2)])}{L("M30 1 V31")}</>,
    negativo_positivo: <>{[4, 14, 24].map((y, i) => [R(30 - [16, 10, 20][i], y, [16, 10, 20][i], 5, 3), R(30.6, y, [22, 26, 14][i], 5, 1)])}{L("M30 1 V31")}</>,
    positivo_negativo: <>{[4, 14, 24].map((y, i) => [R(30 - [16, 10, 20][i], y, [16, 10, 20][i], 5, 1), R(30.6, y, [22, 26, 14][i], 5, 3)])}{L("M30 1 V31")}</>,
  },
  "p_barras_divergentes.estilo": {
    recetario: <>{[4, 14, 24].map((y, i) => [R(30 - [16, 10, 20][i], y, [16, 10, 20][i], 5, 3), R(30.6, y, [22, 26, 14][i], 5, 1), R(4, y + 1.4, 4, 2.2, "t"), R(55, y + 1.4, 4, 2.2, "t")])}{L("M30 1 V31")}</>,
    resumen: <>{[4, 14, 24].map((y, i) => [R(24 - [16, 10, 20][i], y, [16, 10, 20][i], 5, 3), R(24.6, y, [20, 22, 14][i], 5, 1), R(52, y, [6, 4, 7][i], 5, "n")])}{L("M24 1 V31")}</>,
  },
  "p_dumbbell.estilo": {
    recetario: DISPERSA,
    resumen: <>{R(2, 1, 56, 10, "n", 0)}{R(2, 21, 56, 10, "n", 0)}{[[12, 34], [30, 48], [18, 26]].map(([a, b], i) => <g key={a}>{P(a, 6 + i * 10, 1)}{R(b - 2, 4 + i * 10, 4.4, 4.4, 2, 0)}</g>)}</>,
  },
  "p_ranking.estilo": {
    distribucion: <>{[3, 13, 23].map((y, i) => [...apilada(4, y, 44, MEZCLA[i], 6), R(52, y + 1.6, 6, 2.6, "t")])}</>,
    promedio: <>{[6, 16, 26].map((y, i) => <g key={y}>{L(`M4 ${y} H56`, "guia")}{P([14, 28, 42][i], y, 1, 3)}</g>)}</>,
    primeros: barras([48, 32, 20, 10]),
    mapa: calor([1, 2, 3, 3, 2, 1, 2, 3, 3, 2, 1, 2]),
    pares: <>{[4, 14, 24].map((y, i) => [R(30 - [22, 16, 12][i], y, [22, 16, 12][i], 5, 1), R(30.6, y, [12, 18, 22][i], 5, 3)])}</>,
  },
  centro: {
    promedio: <>{L("M4 16 H56", "guia")}{P(26, 16, 1, 3.4)}</>,
    mediana: <>{L("M4 16 H56", "guia")}{R(16, 13, 26, 6, 3, 3)}{L("M28 9 V23", "linea")}</>,
  },
  realce: {
    insignias: ranking(null), coral: ranking(null, "c"),
    llave: ranking(L("M3 3 H1 V20 H3"), 2), contorno: ranking(L("M14 3 H52 V19.5 H14 Z", "linea"), 2),
    banda: <>{R(1, 1, 56, 20, "n", 3)}{ranking(null, 2)}</>, filete: ranking(L("M3 20.8 H56", "linea"), 2), ninguno: ranking(null, 3),
  },
  marca_mediana: {
    linea: <>{[8, 14, 22, 18, 10].map((h, i) => R(6 + i * 10, 28 - h, 9, h, 2, 0))}{L("M30.5 2 V28", "linea")}</>,
    triangulo: <>{[8, 14, 20, 16, 10].map((h, i) => R(6 + i * 10, 24 - h, 9, h, 2, 0))}<path d="M27.5 31 L30.5 26 L33.5 31 Z" className="od-1" /></>,
    ninguna: <>{[8, 14, 20, 16, 10].map((h, i) => R(6 + i * 10, 30 - h, 9, h, 2, 0))}{R(25, 4, 11, 2.6, "t")}</>,
  },
  posicion_etiquetas: {
    segmento: <>{[14, 24, 18].map((h, i) => [R(8 + i * 16, 30 - h, 12, h, 2, 0), R(11 + i * 16, 30 - h / 2 - 1, 6, 2.4, "t")])}</>,
    cima: <>{[12, 21, 16].map((h, i) => [R(8 + i * 16, 30 - h, 12, h, 2, 0), R(11 + i * 16, 25 - h, 6, 2.4, "t")])}</>,
  },
  tipo_rango: { minmax: rango(6, 54), iqr: rango(22, 40), p10_p90: rango(13, 48) },
  encuadre: {
    datos: <><svg x={2} y={0} width={56} height={32} viewBox="8 9 16 12"><path d={mapa} className="od-3" /><path d="M8 14 L18 12 L22 18 L12 21 Z" className="od-1" /></svg></>,
    completo: <g transform="translate(14 0)"><path d={mapa} className="od-3" /><path d="M10 13 L16 12 L18 17 L11 18 Z" className="od-1" /></g>,
  },
  linea: {
    promedio: <>{MARCO}{L("M33 2 V30 M6 14 H54", "linea")}{[[14, 9], [40, 8], [24, 22], [47, 19]].map(([x, y]) => P(x, y, 2))}</>,
    total: <>{MARCO}{L("M26 2 V30 M6 19 H54", "linea")}{[[14, 9], [40, 8], [18, 24], [47, 23]].map(([x, y]) => P(x, y, 2))}</>,
    valor: <>{MARCO}{L("M30 2 V30 M6 16 H54", "linea")}{[[14, 9], [40, 8], [24, 22], [47, 23]].map(([x, y]) => P(x, y, 2))}{R(33, 25, 8, 2.6, "t")}</>,
  },
  destacado: DESTACADO,
  base_en: {
    auto: <>{L("M4 5 H56 M4 13 H56 M4 21 H56", "guia")}{P(18, 5, 1)}{P(38, 13, 2)}{P(26, 21, 1)}{R(4, 27, 22, 3, "t")}</>,
    leyenda: <>{P(6, 4, 1)}{R(11, 2.6, 14, 2.8, "t")}{P(33, 4, 2)}{R(38, 2.6, 14, 2.8, "t")}{L("M4 14 H56 M4 23 H56", "guia")}{P(20, 14, 1)}{P(38, 23, 2)}</>,
    tabla: <>{L("M4 6 H34 M4 16 H34 M4 26 H34", "guia")}{P(14, 6, 1)}{P(26, 16, 2)}{P(18, 26, 1)}{[6, 16, 26].map((y) => [R(39, y - 1.4, 7, 2.8, "t"), R(50, y - 1.4, 7, 2.8, "t")])}</>,
  },
  forma: {
    auto: <>{radar(2)}{R(48, 24, 9, 3, "t")}</>,
    puntos: <>{L("M4 7 H56 M4 16 H56 M4 25 H56", "guia")}{L("M34 7 L22 16 L40 25", "linea")}{L("M44 7 L36 16 L50 25", "linea-2")}</>,
    radar: radar(),
    barras: <>{[2, 12, 22].map((y, i) => [R(4, y, [44, 28, 36][i], 3.8, 1), R(4, y + 4.4, [34, 40, 22][i], 3.8, 3)])}</>,
  },
  fallback_pocos: {
    puntos: <>{L("M4 7 H56 M4 16 H56 M4 25 H56", "guia")}{L("M34 7 L22 16 L40 25", "linea")}{L("M44 7 L36 16 L50 25", "linea-2")}</>,
    barras: <>{[2, 12, 22].map((y, i) => [R(4, y, [44, 28, 36][i], 3.8, 1), R(4, y + 4.4, [34, 40, 22][i], 3.8, 3)])}</>,
  },
  tabla: {
    auto: <><g transform="translate(-13 0)">{radar(2)}</g>{[5, 13, 21].map((y) => R(38, y, 18, 4, "n"))}</>,
    si: <><g transform="translate(-13 0)">{radar()}</g>{[3, 10, 17, 24].map((y) => [R(37, y, 9, 4.4, "n"), R(48, y, 9, 4.4, "n")])}</>,
    no: radar(),
  },
  paleta_calor: { azul: calor([1, 2, 3, 3, 2, 1, 2, 3, 3, 2, 1, 1]), likert: <g className="od-likert">{calor([1, 2, 3, "n", 2, 1, 2, 3, "n", 3, 2, 1])}</g>, propia: <>{R(4, 6, 25, 20, 3)}{R(31, 6, 25, 20, 1)}</> },
  color_calor: {
    continuo: <>{Array.from({ length: 13 }, (_, i) => <rect key={i} x={4 + i * 4} y={9} width={4.2} height={14} className="od-1" opacity={0.12 + i * 0.073} />)}</>,
    tramos: <>{[0.16, 0.42, 0.7, 1].map((o, i) => <rect key={o} x={4 + i * 13.2} y={9} width={12.4} height={14} rx={1} className="od-1" opacity={o} />)}</>,
  },
  // Comparación entre grupos (comparacion/camposComparacion.ts)
  forma_diferencia: {
    auto: DISPERSA,
    extremos: <>{[[10, 50], [16, 44], [8, 38]].map(([a, b], i) => <g key={a}>{L(`M${a} ${6 + i * 10} H${b}`, "guia")}{P((a + b) / 2, 6 + i * 10, "n", 2)}{P((a + b) / 2 + 7, 6 + i * 10, "n", 2)}{P(a, 6 + i * 10, 2, 3)}{P(b, 6 + i * 10, 1, 3)}</g>)}</>,
    barras: <>{[[-1, 20], [1, 24], [1, 9]].map(([s, w], i) => R(s < 0 ? 30 - w : 30, 4 + i * 9.5, w, 5, s < 0 ? 2 : 1, 0))}{L("M30 1 V31")}</>,
  },
  ejes_calor: {
    preguntas: <>{[4, 13, 22].map((y, i) => [R(1, y + 1.8, 20, 2.6, "t"), ...[0, 1, 2].map((j) => R(25 + j * 11.5, y, 10.5, 7, ([1, 2, 3, 3, 1, 2, 2, 3, 1] as const)[i * 3 + j]))])}</>,
    publicos: <>{[0, 1, 2, 3].map((j) => R(12.5 + j * 12, 1, 8, 2.6, "t"))}{[7, 15.5, 24].map((y, i) => [R(1, y + 1.8, 8, 2.6, "t"), ...[0, 1, 2, 3].map((j) => R(11.5 + j * 12, y, 11, 7, ([1, 2, 3, 2, 3, 1, 2, 1, 2, 3, 1, 3] as const)[i * 4 + j]))])}</>,
  },
  pocos_casos: {
    igual: calor([1, 2, 2, 3, 2, 1, 3, 2, 3, 2, 1, 1]),
    gris: calor([1, 2, "n", 3, 2, 1, "n", 2, 3, 2, "n", 1]),
    ocultar: <>{calor([1, 2, 2, 3, 2, 1, 3, 2, 3, 2, 1, 1]).filter((_, i) => i % 4 !== 2)}{[7, 16, 25].map((y) => R(34, y, 5, 1.6, "t"))}</>,
  },
  grosor_diferencia: Object.fromEntries(([["fina", 2.4], ["media", 4.6], ["gruesa", 7.4]] as const).map(([k, h]) => [k, <>{[7, 16, 25].map((y, i) => R(4, y - h / 2, [50, 34, 20][i], h, 1))}</>])),
  leyenda_series: {
    abajo: <>{L("M4 18 L22 12 L40 9 L56 4", "linea")}{L("M4 22 L22 20 L40 17 L56 16", "linea-2")}{R(12, 27, 12, 3, 1)}{R(34, 27, 12, 3, 2)}</>,
    derecha: <>{L("M4 22 L16 16 L28 12 L38 6", "linea")}{L("M4 27 L16 24 L28 22 L38 20", "linea-2")}{R(43, 5, 13, 3, 1)}{R(43, 19, 13, 3, 2)}</>,
  },
  grafico_sub: {
    barras: barras([46, 34, 22, 12]),
    escala: <>{[3, 13, 23].map((y, i) => apilada(4, y, 52, MEZCLA[i], 6))}</>,
  },
  disposicion: {
    costado: <>{R(3, 6, 18, 6, 1)}{R(3, 16, 11, 6, 3)}{L("M28 3 V29", "guia")}{[4, 12, 20].map((y, i) => R(34, y, [22, 16, 9][i], 5, 2))}</>,
    abajo: <>{R(4, 2, 32, 6, 1)}{R(36.6, 2, 19, 6, 3)}{L("M4 13 H56", "guia")}{[17, 25].map((y, i) => R(4, y, [40, 24][i], 5, 2))}</>,
  },
  contar: {
    menciones: <>{R(6, 4, 34, 9, 1, 2)}{R(16, 17, 26, 6, 2, 2)}{R(8, 26, 14, 4, 3, 2)}{R(28, 26, 18, 4, 3, 2)}</>,
    personas: <>{[14, 30, 46].map((x, i) => <g key={x}><circle cx={x} cy={10} r={4.4} className={i < 2 ? "od-1" : "od-3"} /><path d={`M${x - 7} 27 a7 8 0 0 1 14 0 Z`} className={i < 2 ? "od-1" : "od-3"} /></g>)}</>,
  },
};

/** Los rótulos del registro que no caben bajo un dibujo. */
const CORTOS: Readonly<Record<string, string>> = {
  "premisa_posicion.arriba": "Encima", "forma.auto": "Automática", "forma.barras": "Barras", "fallback_pocos.barras": "Barras",
  "tabla.auto": "Automática", "tabla.si": "Siempre", "tabla.no": "Sin tabla", "encuadre.datos": "Áreas con datos", "paleta_calor.likert": "Naranja a verde", "paleta_calor.propia": "Dos colores",
  "forma_diferencia.auto": "Puntos", "forma_diferencia.barras": "Barras", "pocos_casos.igual": "Sin cambio",
  "disposicion.abajo": "Abajo", "series_en.auto": "Automático", "series_en.grupos": "Juntos", "series_en.columnas": "En columnas", "direccion_barras.auto": "Automática", "direccion_barras.barras": "Horizontales", "rotulo_niveles.auto": "Automático", "rotulo_niveles.si": "Dos niveles", "rotulo_niveles.no": "Un nivel", "orden_barras.manual": "A mano", "referencia_barra.pista": "Con fondo", "referencia_barra.eje": "Sin fondo", "realce.coral": "Puesto en coral", "tipo_rango.iqr": "50 % central", "p_barras_divergentes.estilo.resumen": "Sin información aparte",
  "linea.promedio": "Promedio", "linea.total": "Total", "linea.valor": "Un valor", "base_en.auto": "Nota de la base", "base_en.leyenda": "Leyenda", "base_en.tabla": "Columnas",
  "orden.valor": "Por el primer grupo", "orden_por.primero": "Primer público", "orden_por.promedio": "Promedio", "orden.declarado": "Declarado", "orden.instrumento": "Instrumento", "orden_barras.instrumento": "Instrumento",
  "realce.insignias": "Puesto en azul", "realce.llave": "Llave", "realce.contorno": "Contorno", "realce.banda": "Tarjeta", "realce.filete": "Filete", "realce.ninguno": "Sin realce",
  "posicion_etiquetas.segmento": "En la barra", "posicion_etiquetas.cima": "Encima",
};

const de = <T,>(tabla: Readonly<Record<string, T>>, graficador: string, arg: string): T | undefined => tabla[`${graficador}.${arg}`] ?? tabla[arg];

/** El dibujo de una opción, o `null` si no tiene. */
export function dibujoDeOpcion(graficador: string, arg: string, valor: string): JSX.Element | null {
  const d = de(DIBUJOS, graficador, arg)?.[valor];
  return d ? <svg viewBox="0 0 60 32" className="pulso-od-dibujo" aria-hidden="true" focusable="false">{d}</svg> : null;
}

/** El rótulo bajo el dibujo: el corto si el del registro no cabe. */
export const rotuloDeOpcion = (graficador: string, arg: string, valor: string, rotulo: string): string =>
  CORTOS[`${graficador}.${arg}.${valor}`] ?? CORTOS[`${arg}.${valor}`] ?? rotulo;
