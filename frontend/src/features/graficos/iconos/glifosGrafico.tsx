// Glifos de los tipos de gráfico (F6.2; dirección F6 §4.4 y §6 `GlifoGrafico`). Distintos de los íconos de 16–24 px
// (iconosGrafico.tsx): aquí el esqueleto de lo que el recetario dibuja tiene sitio para rótulos, cifras y leyenda, en un
// lienzo 16:10 de 160 × 100. Mismas reglas que el estándar (principio 4): la categoría mayor en el tono principal y las
// demás en el de apoyo; escalas de más intensa a menos; SIN INF en neutro al final; columna Top Two Box en verde; cifras
// «31%» sin espacio y en negrita. Los colores no viven aquí: cada pieza lleva una clase de tono que glifoGrafico.css
// resuelve con tokens `--pulso-*`.

import { BarrasComparativas, filasDe, filaY, PuntosComparativos } from "./glifoRadarPocos";
import { GLIFOS_INDICADORES } from "./glifosIndicadores";
import { GLIFOS_PUBLICO } from "./glifosPublico";

type Tono = "p" | "a" | "e1" | "e2" | "e3" | "e4" | "n" | "v" | "r";
/**
 * Lo que el dibujo puede reflejar del gráfico real (la maqueta de la lámina, ítem 9); sin opciones, el dibujo del catálogo.
 * Sólo ajustes que la lámina nativa dibuja: lo que el motor descarta no se promete aquí (ver argsDatosGrafico RETIRADOS).
 */
export type OpcionesGlifo = {
  ttb?: boolean; btb?: boolean;
  /** Sin cifras de ejemplo («64%», «31%»): en la maqueta parecían resultados (catálogo del recetario, M6). */
  sinCifras?: boolean;
  /** «Resaltar la barra más alta»: sin él, todas las barras en el mismo tono (por defecto, en el catálogo, sí). */
  mayor?: boolean;
  /** Dividido por un cruce: dos series lado a lado con su leyenda. */
  grupos?: boolean;
  /** Diferencias entre grupos (ADR 0128): la cápsula ▲ de la lámina junto a las barras que difieren, no un punto rojo. */
  significancia?: boolean;
  /** Ranking en barras: las marcas 0–100 % bajo las barras, con sus guías. */
  marcas?: boolean;
  /** Lo que excede el máximo se junta en «Otros», al final y en neutro. */
  otros?: boolean;
  /** Ranking recortado a las primeras N (el dibujo tiene cinco filas). */
  topN?: number;
  /** Una categoría destacada en el color de énfasis. */
  resaltar?: boolean;
  /** Divergentes: el neutro partido a cada lado del cero (por defecto sí). */
  neutro?: boolean;
  /** Brecha: la diferencia escrita al margen (por defecto sí). */
  brecha?: boolean;
  /** Serie: las cifras sobre cada punto (por defecto sí). */
  cifras?: boolean;
  /** Radar entre públicos: la tabla al costado (por defecto sí). */
  tabla?: boolean;
  /** Radar entre públicos: lo que el motor dibuja de verdad (formaEfectivaRadar); sin valor, el radar. */
  formaRadar?: "radar" | "puntos" | "barras";
  /** Radar entre públicos: cuántos criterios tiene (vértices del radar y filas de las otras formas; 3 a 8). */
  criterios?: number;
  /** Nube: el ranking de las palabras al costado (por defecto sí). */
  ranking?: boolean;
  /** Matriz de cuadrantes: cuál lleva fondo. */
  destacado?: "arriba_izq" | "arriba_der" | "abajo_izq" | "abajo_der" | "ninguno";
  /** Tabla: celdas bajo el umbral en rojo. */
  rojo?: boolean;
};
type DibujoGlifo = (o?: OpcionesGlifo) => JSX.Element;

export const GLIFO = { w: 160, h: 100 } as const;

const r2 = (n: number): number => Math.round(n * 100) / 100;

/**
 * Geometría también como estilo: Chrome anima el cambio de una propiedad de estilo pero no el de un atributo, y la maqueta
 * transita sus piezas cuando cambia un ajuste (fichaRanura.css). El atributo queda para quien lea el SVG sin estilos.
 */
const geom = (x: number, y: number, w: number, h: number) => ({ x: r2(x), y: r2(y), width: r2(w), height: r2(h) });

function Barra({ x, y, w, h, t = "a", rx = 1.5 }: { x: number; y: number; w: number; h: number; t?: Tono; rx?: number }) {
  const g = geom(x, y, w, h);
  return <rect {...g} style={g} rx={rx} className={`pulso-glifo__${t}`} />;
}

/** Rótulo de categoría o de eje: un renglón tenue. */
function Rotulo({ x, y, w }: { x: number; y: number; w: number }) {
  const g = geom(x, y, w, 3);
  return <rect {...g} style={g} rx={1.5} className="pulso-glifo__rotulo" />;
}

/** Cifra rotulada sobre o junto a la barra: un renglón más firme que el rótulo. */
function Valor({ x, y, w = 10, verde = false, rojo = false }: { x: number; y: number; w?: number; verde?: boolean; rojo?: boolean }) {
  const g = geom(x, y, w, 3.5);
  return <rect {...g} style={g} rx={1.75} className={`pulso-glifo__valor${verde ? " is-verde" : ""}${rojo ? " is-rojo" : ""}`} />;
}

function Eje({ d }: { d: string }) {
  return <path d={d} className="pulso-glifo__eje" />;
}

function Trazo({ d, t = "a", ancho = 2 }: { d: string; t?: Tono; ancho?: number }) {
  return <path d={d} className={`pulso-glifo__trazo-${t}`} strokeWidth={ancho} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
}

function Punto({ cx, cy, r = 3.5, t = "a" }: { cx: number; cy: number; r?: number; t?: Tono }) {
  const g = { cx: r2(cx), cy: r2(cy), r };
  return <circle {...g} style={g} className={`pulso-glifo__${t}`} />;
}

/** Filas que llevan la cápsula en el dibujo: sólo las que difieren, como en la lámina (no todas). */
const FILAS_CON_DIFERENCIA: ReadonlySet<number> = new Set([0, 2]);

/** La cápsula ▲A de la lámina en miniatura: banda clara con el triángulo en azul (tokens --pulso-sig-*). */
function CapsulaGlifo({ x, y }: { x: number; y: number }) {
  const g = geom(x, y, 12, 5.6);
  return (
    <g className="pulso-glifo__sig">
      <rect {...g} style={g} rx={2.8} className="pulso-glifo__sig-capsula" />
      <path d={`M${r2(x + 2)} ${r2(y + 4.3)}L${r2(x + 3.9)} ${r2(y + 1.3)}L${r2(x + 5.8)} ${r2(y + 4.3)}Z`} className="pulso-glifo__sig-tri" />
      <rect x={r2(x + 7)} y={r2(y + 1.6)} width={3} height={2.4} rx={0.6} className="pulso-glifo__sig-tri" />
    </g>
  );
}

function Cifra({ x, y, tam, texto, anclaje = "middle" }: { x: number; y: number; tam: number; texto: string; anclaje?: "start" | "middle" }) {
  return <text x={x} y={y} fontSize={tam} textAnchor={anclaje} className="pulso-glifo__cifra">{texto}</text>;
}

/** Leyenda: cuadros de color con su rótulo, en fila. */
function Leyenda({ x, y, tonos }: { x: number; y: number; tonos: readonly Tono[] }) {
  return (
    <>
      {tonos.map((t, i) => (
        <g key={t}>
          <Barra x={x + i * 26} y={y} w={5} h={5} t={t} rx={1} />
          <Rotulo x={x + i * 26 + 7} y={y + 1} w={14} />
        </g>
      ))}
    </>
  );
}

const polar = (cx: number, cy: number, r: number, frac: number): [number, number] => {
  const a = -Math.PI / 2 + frac * 2 * Math.PI;
  return [r2(cx + r * Math.cos(a)), r2(cy + r * Math.sin(a))];
};

/** Sector circular de `desde` a `hasta` (fracciones de vuelta, 0 arriba y en sentido horario). */
function sector(cx: number, cy: number, r: number, desde: number, hasta: number): string {
  const [x0, y0] = polar(cx, cy, r, desde);
  const [x1, y1] = polar(cx, cy, r, hasta);
  return `M${cx} ${cy}L${x0} ${y0}A${r} ${r} 0 ${hasta - desde > 0.5 ? 1 : 0} 1 ${x1} ${y1}Z`;
}

function arco(cx: number, cy: number, r: number, desde: number, hasta: number): string {
  const [x0, y0] = polar(cx, cy, r, desde);
  const [x1, y1] = polar(cx, cy, r, hasta);
  return `M${x0} ${y0}A${r} ${r} 0 ${hasta - desde > 0.5 ? 1 : 0} 1 ${x1} ${y1}`;
}

function poligono(cx: number, cy: number, r: number, k: readonly number[]): string {
  return k.map((f, i) => polar(cx, cy, r * f, i / k.length).join(",")).join(" ");
}

function Radar({ cx, cy, r, lados, series, ejes = false }: {
  cx: number; cy: number; r: number; lados: number; series: ReadonlyArray<{ k: readonly number[]; t: Tono }>; ejes?: boolean;
}) {
  const uno = Array.from({ length: lados }, () => 1);
  return (
    <>
      {ejes && uno.map((_, i) => {
        const [x, y] = polar(cx, cy, r, i / lados);
        return <line key={i} x1={cx} y1={cy} x2={x} y2={y} className="pulso-glifo__eje-radar" />;
      })}
      <polygon points={poligono(cx, cy, r, uno)} className="pulso-glifo__rejilla" />
      <polygon points={poligono(cx, cy, r * 0.55, uno)} className="pulso-glifo__rejilla" />
      {series.map(({ k, t }) => (
        <polygon key={t} points={poligono(cx, cy, r, k)} className={`pulso-glifo__area-${t}`} />
      ))}
    </>
  );
}

const ESCALA: readonly Tono[] = ["e1", "e2", "e3", "e4", "n"];

const GLIFOS: Readonly<Record<string, DibujoGlifo>> = {
  ...GLIFOS_PUBLICO,
  ...GLIFOS_INDICADORES,   // F3.4: los graficadores de indicadores (glifosIndicadores.tsx)
  // Columnas de mayor a menor con su cifra encima (recetario p68).
  // Con grupos (maqueta): cada categoría con una columna por grupo y la leyenda arriba.
  p_barras_categoricas: (o) => {
    const altos = [62, 46, 34, 22, 12];
    const segundo = [48, 52, 24, 28, 8];
    const g = !!o?.grupos;
    const tope = g ? 18 : 84;
    return (
      <>
        {altos.map((h0, i) => {
          const x = 20 + i * 27;
          const h = g ? h0 * 0.82 : h0;
          const h2 = segundo[i] * 0.82;
          return (
            <g key={i}>
              <Barra x={x} y={84 - h} w={g ? 9 : 18} h={h} t={g ? "p" : o?.resaltar ? (i === 2 ? "p" : "n") : i === 0 && (o?.mayor ?? true) ? "p" : "a"} />
              {g && <Barra x={x + 9.6} y={84 - h2} w={8.4} h={h2} t="a" />}
              {!g && <Valor x={x + 3} y={84 - h - 7} w={12} />}
              {o?.significancia && FILAS_CON_DIFERENCIA.has(i) && <CapsulaGlifo x={x - 1.5} y={84 - h - 8} />}
              <Rotulo x={x + 2} y={88} w={14} />
            </g>
          );
        })}
        {g && tope < 84 && <Leyenda x={40} y={4} tonos={["p", "a"]} />}
        <Eje d="M14 84H146" />
      </>
    );
  },
  // Dicotómica (recetario 76): una barra partida a todo el ancho, con las dos cifras grandes en los polos.
  p_dicotomica: () => (
    <>
      <Valor x={14} y={28} w={30} />
      <Valor x={120} y={28} w={26} />
      <Barra x={14} y={42} w={104} h={22} t="p" />
      <Barra x={118} y={42} w={28} h={22} t="a" />
      <Rotulo x={14} y={70} w={30} />
      <Rotulo x={120} y={70} w={24} />
    </>
  ),
  // Ranking en barras horizontales, rótulo a la izquierda y cifra al final (p73).
  // Con «Otros» (maqueta): la última barra es el resto, en neutro. Con grupos: dos barras finas por categoría.
  p_barras_agrupadas: (o) => {
    const largos = [96, 74, 58, 40, 24];
    const segundo = [80, 82, 44, 50, 18];
    const g = !!o?.grupos;
    return (
      <>
        {largos.map((w, i) => {
          const y = 14 + i * 15;
          const otros = !!o?.otros && i === largos.length - 1;
          return (
            <g key={i}>
              <Rotulo x={12} y={y + 3} w={22} />
              <Barra x={42} y={y} w={w} h={g ? 4.6 : 9} t={otros ? "n" : g ? "p" : o?.resaltar ? (i === 2 ? "p" : "n") : i === 0 && (o?.mayor ?? true) ? "p" : "a"} />
              {g && <Barra x={42} y={y + 5.2} w={segundo[i]} h={4.6} t="a" />}
              <Valor x={46 + Math.max(w, g ? segundo[i] : 0)} y={y + 2.75} />
              {o?.significancia && FILAS_CON_DIFERENCIA.has(i) && <CapsulaGlifo x={46 + Math.max(w, g ? segundo[i] : 0) + 13} y={y + 1.7} />}
            </g>
          );
        })}
        {o?.marcas && [0, 1, 2, 3, 4].map((k) => (
          <g key={`m${k}`}>
            <path d={`M${42 + k * 24} 10V88`} className="pulso-glifo__rejilla" />
            <Rotulo x={38 + k * 24} y={92} w={8} />
          </g>
        ))}
        <Eje d="M40 10V88" />
      </>
    );
  },
  // Lista ordenada, en barras desde el 2026-12-29.
  // Con «Conservar sólo las primeras» (maqueta) salen menos filas, más holgadas; «Destacar» pinta una en énfasis.
  p_lollipop: (o) => {
    const fines = [136, 114, 98, 80, 64];
    const n = Math.max(1, Math.min(fines.length, o?.topN ?? fines.length));
    const paso = n === fines.length ? 15 : Math.min(22, 72 / n);
    const y0 = 18 + (fines.length * 15 - n * paso) / 2;
    return (
      <>
        {fines.slice(0, n).map((x, i) => {
          const y = y0 + i * paso;
          const t: Tono = o?.resaltar && i === 2 ? "r" : i === 0 ? "p" : "a";
          return (
            <g key={i}>
              <Rotulo x={12} y={y - 1.5} w={22} />
              <Barra x={42} y={y - 4.5} w={x - 42} h={9} t={t} />
            </g>
          );
        })}
        <Eje d="M40 10V88" />
      </>
    );
  },
  // Ranking de una pregunta de ordenamiento: puesto, rótulo, barra al 100 % por lugares (del primero, en el tono
  // principal, al último) y la posición promedio en la columna de la derecha. "Destacar" pinta el puesto en énfasis.
  p_ranking: (o) => {
    const filas = [[40, 26, 18, 10], [30, 30, 22, 12], [20, 24, 30, 20], [10, 14, 24, 46]];
    const tonos: readonly Tono[] = ["p", "e2", "a", "n"];
    return (
      <>
        {filas.map((seg, i) => {
          const y = 14 + i * 19;
          let x = 46;
          return (
            <g key={y}>
              <Punto cx={14} cy={y + 5} r={4} t={o?.resaltar && i === 2 ? "r" : i === 0 ? "p" : "a"} />
              <Rotulo x={21} y={y + 3.5} w={20} />
              {seg.map((w, j) => {
                const b = <Barra key={j} x={x} y={y} w={w - 0.8} h={10} t={tonos[j]} rx={0.5} />;
                x += w;
                return b;
              })}
              {!o?.sinCifras && <Valor x={140} y={y + 3.25} w={12} />}
            </g>
          );
        })}
      </>
    );
  },
  // Matriz de cuadrantes (p91): el cuadrante destacado con fondo, las dos líneas de corte y los puntos.
  p_matriz_cuadrantes: (o) => {
    const puntos: ReadonlyArray<readonly [number, number, boolean]> = [[40, 30, true], [55, 40, true], [110, 26, false], [128, 52, false],
      [70, 74, false], [118, 80, false], [46, 84, false]];
    return (
      <>
        {o?.destacado !== "ninguno" && (
          <rect x={o?.destacado?.endsWith("der") ? 88 : 20} y={o?.destacado?.startsWith("abajo") ? 56 : 14}
            width={o?.destacado?.endsWith("der") ? 68 : 68} height={o?.destacado?.startsWith("abajo") ? 40 : 42} rx={2} className="pulso-glifo__area-a" />
        )}
        <Trazo d="M88 14V100M20 56H156" ancho={1.5} t="n" />
        {puntos.map(([x, y, d]) => <Punto key={`${x}-${y}`} cx={x} cy={y} r={4} t={d ? "a" : "p"} />)}
      </>
    );
  },
  // Pregunta filtro y subpregunta (p193): la dicotomía en columna, la llave desde lo que habilita hasta el título de la
  // subpregunta y sus barras al costado.
  p_filtro_subpregunta: () => (
    <>
      <Rotulo x={12} y={8} w={50} />
      <Barra x={30} y={18} w={18} h={52} t="a" rx={0} />
      <Barra x={30} y={70} w={18} h={18} t="p" rx={0} />
      <Valor x={12} y={42} w={14} />
      <Valor x={12} y={77} w={14} />
      <Trazo d="M51 70H54V88H51M54 79H70V11H86" t="p" ancho={1.5} />
      <Rotulo x={88} y={8} w={50} />
      {[24, 42, 60, 78].map((y, i) => (
        <g key={y}>
          <Rotulo x={88} y={y + 2} w={16} />
          <Barra x={108} y={y} w={[34, 26, 18, 10][i]} h={8} t="p" />
        </g>
      ))}
    </>
  ),
  // Brecha entre dos públicos (p88).
  // La brecha escrita al margen (por defecto); sin ella, los pares llegan al borde.
  p_dumbbell: (o) => {
    const conBrecha = o?.brecha ?? false;
    const k = conBrecha ? 0.86 : 1;
    const pares: ReadonlyArray<readonly [number, number]> = ([[60, 128], [72, 118], [54, 100], [86, 136]] as const)
      .map(([a, b]) => [40 + (a - 40) * k, 40 + (b - 40) * k] as const);
    return (
      <>
        {pares.map(([a, b], i) => {
          const y = 20 + i * 18;
          return (
            <g key={y}>
              <Rotulo x={12} y={y - 1.5} w={24} />
              <Trazo d={`M${a} ${y}H${b}`} ancho={2.5} t="n" />
              <Punto cx={a} cy={y} r={4} t="a" />
              <Punto cx={b} cy={y} r={4} t="p" />
              {conBrecha && <Valor x={136} y={y - 1.75} w={12} />}
            </g>
          );
        })}
      </>
    );
  },
  // Panorama de públicos (ADR 0134): una fila por público con un punto por pregunta, la mediana de la fila como marca
  // vertical, la referencia punteada (60 % por defecto) y la columna lateral Mediana / Bajo 60%.
  p_panorama: () => {
    const filas: ReadonlyArray<readonly number[]> = [[52, 66, 74, 88, 104], [60, 78, 96, 108, 118], [46, 58, 70, 82, 112]];
    const medianas = [74, 96, 70];
    return (
      <>
        <path d="M92 10V82" className="pulso-glifo__trazo-n" strokeWidth={1} strokeDasharray="2 2" fill="none" />
        {filas.map((xs, i) => {
          const y = 22 + i * 24;
          const m = medianas[i] ?? 80;
          return (
            <g key={y}>
              <Rotulo x={12} y={y - 1.5} w={24} />
              <Trazo d={`M44 ${y}H122`} ancho={1} t="n" />
              {xs.map((x) => <Punto key={x} cx={x} cy={y} r={3} t="a" />)}
              <Trazo d={`M${m} ${y - 7}V${y + 7}`} ancho={2.5} t="p" />
              <Valor x={130} y={y - 1.75} w={10} />
              <Valor x={144} y={y - 1.75} w={8} />
            </g>
          );
        })}
      </>
    );
  },
  // Síntesis, premisas ordenadas: una barra por pregunta con su rótulo y su cifra, de mayor a menor.
  p_sintesis_premisas: () => {
    const anchos = [96, 84, 72, 60, 46];
    return (
      <>
        {anchos.map((w, i) => {
          const y = 12 + i * 16;
          return (
            <g key={y}>
              <Rotulo x={8} y={y + 4} w={26} />
              <Barra x={40} y={y} w={w} h={9} t={i === 0 ? "p" : "a"} />
              <Valor x={44 + w} y={y + 2.75} w={10} />
            </g>
          );
        })}
      </>
    );
  },
  // Síntesis, mapa de calor: preguntas en filas, grupos en columnas, tono según la cifra.
  p_sintesis_calor: () => {
    const valores = [[4, 2, 3, 1], [1, 3, 4, 2], [2, 4, 1, 3], [3, 1, 2, 4]];
    return (
      <>
        {[0, 1, 2, 3].map((j) => <Rotulo key={j} x={46 + j * 26 + 4} y={10} w={16} />)}
        {valores.map((fila, i) => {
          const y = 18 + i * 19;
          return (
            <g key={i}>
              <Rotulo x={10} y={y + 7} w={30} />
              {fila.map((v, j) => (
                <Barra key={j} x={46 + j * 26} y={y} w={24} h={17} t={(["e4", "e3", "e2", "e1"] as const)[v - 1]} rx={1} />
              ))}
            </g>
          );
        })}
      </>
    );
  },
  // Columnas por público: un panel por público, una columna por respuesta y su cifra encima.
  p_sintesis_columnas: () => (
    <>
      {[[8, 14, 24, 40, 30], [10, 26, 38, 22, 12]].map((altos, k) => (
        <g key={k}>
          <Rotulo x={22 + k * 76} y={10} w={24} />
          {altos.map((h, j) => <Barra key={j} x={10 + k * 76 + j * 11} y={84 - h * 1.35} w={9} h={h * 1.35} t={(["e1", "e2", "e2", "e3", "e4"] as const)[j]} rx={1} />)}
        </g>
      ))}
    </>
  ),
  // Síntesis, puntos por grupo: una fila por pregunta, un punto por grupo sobre una línea gris.
  p_sintesis_puntos: () => {
    const filas: ReadonlyArray<readonly number[]> = [[70, 96, 128], [60, 88, 116], [52, 74, 140], [64, 100, 120]];
    return (
      <>
        {filas.map((xs, i) => {
          const y = 18 + i * 20;
          return (
            <g key={y}>
              <Rotulo x={8} y={y - 1.5} w={28} />
              <Trazo d={`M${xs[0]} ${y}H${xs[xs.length - 1]}`} ancho={2} t="n" />
              {xs.map((x, k) => <Punto key={x} cx={x} cy={y} r={3.5} t={k === xs.length - 1 ? "p" : "a"} />)}
            </g>
          );
        })}
      </>
    );
  },
  // Síntesis, pendiente entre mediciones: dos columnas (anterior y actual) y una línea por pregunta con sus cifras.
  p_sintesis_pendiente: () => {
    const lineas: ReadonlyArray<readonly [number, number]> = [[30, 16], [52, 40], [70, 58], [42, 78]];
    return (
      <>
        <Trazo d="M44 10V90M104 10V90" ancho={1} t="n" />
        {lineas.map(([a, b], i) => (
          <g key={i}>
            <Valor x={26} y={a - 1.75} w={12} />
            <Trazo d={`M44 ${a}L104 ${b}`} ancho={2} t={i === 0 ? "p" : "a"} />
            <Punto cx={44} cy={a} r={3} t="a" />
            <Punto cx={104} cy={b} r={3} t={i === 0 ? "p" : "a"} />
            <Valor x={110} y={b - 1.75} w={12} />
            <Rotulo x={126} y={b - 1.5} w={26} />
          </g>
        ))}
      </>
    );
  },
  // Síntesis, resultado por año: un panel por público con las mediciones anteriores en claro y la actual en azul.
  p_sintesis_anios: () => {
    const paneles: ReadonlyArray<readonly number[]> = [[40, 46, 54], [30, 38, 34], [48, 42, 50]];
    return (
      <>
        {paneles.map((alturas, p) => {
          const x = 10 + p * 48;
          return (
            <g key={x}>
              <Rotulo x={x} y={12} w={26} />
              {alturas.map((h, i) => <Barra key={i} x={x + i * 13} y={84 - h} w={11} h={h} t={i === 2 ? "p" : "a"} />)}
              <Trazo d={`M${x} 84H${x + 37}`} ancho={1} t="n" />
            </g>
          );
        })}
      </>
    );
  },
  // Fortalezas y alertas (ADR 0135): dos columnas de barras con su rótulo, las más altas y las más bajas.
  p_fortalezas: () => {
    const altas = [62, 54, 48, 42];
    const bajas = [18, 24, 30, 36];
    return (
      <>
        {altas.map((w, i) => {
          const y = 16 + i * 18;
          return (
            <g key={`a${y}`}>
              <Rotulo x={8} y={y + 1.5} w={14} />
              <Barra x={8} y={y + 6} w={w * 0.85} h={6} t={i === 0 ? "p" : "a"} />
            </g>
          );
        })}
        <Trazo d="M80 10V82" ancho={1} t="n" />
        {bajas.map((w, i) => {
          const y = 16 + i * 18;
          return (
            <g key={`b${y}`}>
              <Rotulo x={88} y={y + 1.5} w={14} />
              <Barra x={88} y={y + 6} w={w * 0.85} h={6} t="n" />
            </g>
          );
        })}
      </>
    );
  },
  // Cobertura y participación (ADR 0135): la cifra de cada público a la izquierda; a la derecha, la tasa y la meta.
  p_cobertura: () => {
    const filas: ReadonlyArray<readonly [number, number]> = [[58, 40], [64, 40], [64, 60]];
    return (
      <>
        {filas.map(([tasa, meta], i) => {
          const y = 14 + i * 26;
          return (
            <g key={y}>
              <Barra x={8} y={y} w={22} h={12} t={i === 0 ? "p" : "a"} rx={2} />
              <Rotulo x={36} y={y + 3} w={22} />
              <Barra x={78} y={y} w={tasa} h={6} t="p" />
              <Barra x={78} y={y + 8} w={meta} h={6} t="n" />
            </g>
          );
        })}
        <Trazo d="M76 10V86" ancho={1} t="n" />
      </>
    );
  },
  // Escala por premisa, de la más intensa a SIN INF, con su columna Top Two Box (p78).
  // Con opciones (maqueta), la columna Top Two Box sólo si el gráfico la lleva, y la Bottom Two Box a su lado.
  p_barras_multiapiladas: (o) => {
    const filas = [[30, 24, 14, 10, 6], [22, 26, 20, 10, 6], [36, 20, 14, 8, 6], [18, 22, 24, 14, 6]];
    const ttb = o?.ttb ?? true;
    const btb = ttb && !!o?.btb;
    // Ancho para las barras: sin columnas llegan al borde; cada columna resta 24.
    const fin = 149 - (ttb ? 24 : 0) - (btb ? 24 : 0);
    const escala = (fin - 40) / 84;
    return (
      <>
        {btb && <rect x={fin + 4} y={10} width={20} height={80} rx={2} className="pulso-glifo__btb" />}
        {ttb && <rect x={129} y={10} width={20} height={80} rx={2} className="pulso-glifo__ttb" />}
        {filas.map((seg, i) => {
          const y = 14 + i * 18;
          let x = 40;
          return (
            <g key={y}>
              <Rotulo x={12} y={y + 4} w={22} />
              {seg.map((w, j) => {
                const b = <Barra key={j} x={x} y={y} w={w * escala - 0.8} h={11} t={ESCALA[j]} rx={0.5} />;
                x += w * escala;
                return b;
              })}
              {btb && <Valor x={fin + 7} y={y + 3.75} w={14} />}
              {ttb && <Valor x={132} y={y + 3.75} w={14} verde />}
            </g>
          );
        })}
      </>
    );
  },
  // Una escala en barras al 100 % con su leyenda debajo (p76–77).
  p_barras_apiladas: () => {
    const filas = [[44, 36, 26, 18, 8], [30, 40, 32, 22, 8]];
    return (
      <>
        {filas.map((seg, i) => {
          const y = 22 + i * 26;
          let x = 14;
          return (
            <g key={y}>
              {seg.map((w, j) => {
                const b = <Barra key={j} x={x} y={y} w={w - 0.8} h={16} t={ESCALA[j]} rx={0.5} />;
                x += w;
                return b;
              })}
            </g>
          );
        })}
        <Leyenda x={18} y={82} tonos={ESCALA} />
      </>
    );
  },
  // Divergentes: desacuerdo a la izquierda, acuerdo a la derecha del cero (p71).
  // Con el neutro partido (maqueta, por defecto), media barra neutra a cada lado del cero.
  p_barras_divergentes: (o) => {
    const izq = [[10, 8], [16, 10], [8, 6], [20, 12], [12, 8]];
    const der = [[40, 14], [30, 16], [46, 12], [22, 14], [34, 16]];
    const m = o?.neutro ? 5 : 0;
    return (
      <>
        {izq.map(([a, b], i) => {
          const y = 14 + i * 15;
          const [c, d] = der[i];
          return (
            <g key={i}>
              <Barra x={80 - m - a - b} y={y} w={b - 0.8} h={10} t="e4" rx={0.5} />
              <Barra x={80 - m - a} y={y} w={a} h={10} t="e3" rx={0.5} />
              {m > 0 && <Barra x={80 - m} y={y} w={m * 2} h={10} t="n" rx={0.5} />}
              <Barra x={80 + m} y={y} w={c - 0.8} h={10} t="e1" rx={0.5} />
              <Barra x={80 + m + c} y={y} w={d} h={10} t="e2" rx={0.5} />
            </g>
          );
        })}
        <Eje d="M80 9V91" />
      </>
    );
  },
  // Torta de dos o tres porciones con su leyenda (p69).
  // Con «Otros» (maqueta): una porción más, la del resto, en neutro.
  p_pie: (o) => (
    <>
      <path d={sector(56, 50, 36, 0, 0.56)} className="pulso-glifo__p" />
      <path d={sector(56, 50, 36, 0.56, o?.otros ? 0.76 : 0.86)} className="pulso-glifo__a" />
      {o?.otros && <path d={sector(56, 50, 36, 0.76, 0.86)} className="pulso-glifo__e3" />}
      <path d={sector(56, 50, 36, 0.86, 1)} className="pulso-glifo__n" />
      <Leyenda x={104} y={30} tonos={["p"]} />
      <Leyenda x={104} y={46} tonos={["a"]} />
      <Leyenda x={104} y={62} tonos={["n"]} />
    </>
  ),
  // Dona de dos porciones con la cifra al centro (p70); con «Otros» (maqueta), el resto en neutro.
  p_donut: (o) => (
    <>
      <circle cx={56} cy={50} r={30} className="pulso-glifo__trazo-a" strokeWidth={14} fill="none" />
      <path d={arco(56, 50, 30, 0, 0.64)} className="pulso-glifo__trazo-p" strokeWidth={14} fill="none" />
      {o?.otros && <path d={arco(56, 50, 30, 0.84, 0.97)} className="pulso-glifo__trazo-n" strokeWidth={14} fill="none" />}
      {o?.sinCifras ? <Valor x={46} y={48} w={20} /> : <Cifra x={56} y={55} tam={14} texto="64%" />}
      <Leyenda x={104} y={38} tonos={["p"]} />
      <Leyenda x={104} y={56} tonos={["a"]} />
    </>
  ),
  // Histograma: columnas contiguas, la moda en el principal (p81).
  p_histograma: () => {
    const altos = [12, 24, 40, 58, 66, 48, 30, 14];
    return (
      <>
        {altos.map((h, i) => (
          <Barra key={i} x={20 + i * 15} y={84 - h} w={14.2} h={h} t={i === 4 ? "p" : "a"} rx={0} />
        ))}
        <Eje d="M14 84H146" />
        {[20, 65, 110].map((x) => <Rotulo key={x} x={x} y={88} w={12} />)}
      </>
    );
  },
  // Indicador numérico: columnas de promedios con su valor encima (p82).
  p_numerico: () => {
    const altos = [52, 64, 40, 58];
    return (
      <>
        {altos.map((h, i) => {
          const x = 22 + i * 34;
          return (
            <g key={x}>
              <Barra x={x} y={84 - h} w={20} h={h} t={i === 1 ? "p" : "a"} />
              <Valor x={x + 3} y={84 - h - 7} w={14} />
              <Rotulo x={x + 3} y={88} w={14} />
            </g>
          );
        })}
        <Eje d="M14 84H146" />
      </>
    );
  },
  // Cajas: bigotes, cuartiles y mediana (p84).
  p_boxplot: () => {
    const cajas: ReadonlyArray<readonly [number, number, number, number, number]> = [
      [16, 30, 42, 56, 78], [12, 22, 34, 48, 70], [24, 38, 50, 62, 84],
    ];
    return (
      <>
        {cajas.map(([s, q1, m, q3, i], k) => {
          const x = 30 + k * 44;
          const t: Tono = k === 1 ? "p" : "a";
          return (
            <g key={x}>
              <Trazo d={`M${x + 10} ${s}V${q1}M${x + 10} ${q3}V${i}M${x + 4} ${s}H${x + 16}M${x + 4} ${i}H${x + 16}`} ancho={1.5} t="n" />
              <Barra x={x} y={q1} w={20} h={q3 - q1} t={t} />
              <path d={`M${x} ${m}H${x + 20}`} className="pulso-glifo__corte" />
              <Rotulo x={x + 3} y={90} w={14} />
            </g>
          );
        })}
      </>
    );
  },
  // Media y rango por grupo (p83).
  p_media_rango: () => {
    const filas: ReadonlyArray<readonly [number, number, number]> = [[52, 96, 132], [48, 82, 116], [64, 104, 140], [44, 70, 108]];
    return (
      <>
        {filas.map(([a, m, b], i) => {
          const y = 20 + i * 18;
          return (
            <g key={y}>
              <Rotulo x={12} y={y - 1.5} w={24} />
              <Trazo d={`M${a} ${y}H${b}`} ancho={3} t="a" />
              <Punto cx={m} cy={y} r={4.5} t="p" />
            </g>
          );
        })}
      </>
    );
  },
  // Un porcentaje por grupo: una barra por grupo, en su orden, con la cifra y los casos al lado.
  p_puntos_comparativos: () => (
    <>
      {[70, 92, 58, 80].map((w, i) => {
        const y = 14 + i * 19;
        return (
          <g key={y}>
            <Rotulo x={12} y={y + 3} w={22} />
            <Barra x={42} y={y} w={w} h={9} t={i === 1 ? "p" : "a"} />
            <Valor x={46 + w} y={y + 2.75} />
          </g>
        );
      })}
      <Eje d="M40 10V88" />
    </>
  ),
  // Total y línea por nivel (CCSS 2026): arriba la franja del total partida en sus segmentos; abajo, una línea por serie
  // con un punto por nivel del eje, la primera en el principal. Con `cifras`, un rótulo sobre cada punto de esa línea.
  p_lineas_nivel: (o) => {
    const xs = [28, 62, 96, 130];
    const p = [70, 62, 52, 44];
    const a = [80, 78, 74, 70];
    const linea = (ys: readonly number[]) => xs.map((x, i) => `${i ? "L" : "M"}${x} ${ys[i]}`).join("");
    return (
      <>
        <Rotulo x={16} y={10} w={36} />
        <rect x={16} y={16} width={62} height={12} className="pulso-glifo__p" />
        <rect x={78} y={16} width={36} height={12} className="pulso-glifo__a" />
        <rect x={114} y={16} width={32} height={12} className="pulso-glifo__n" />
        <Eje d="M16 88H146" />
        <Trazo d={linea(a)} t="a" ancho={2} />
        <Trazo d={linea(p)} t="p" ancho={2.5} />
        {xs.map((x, i) => (
          <g key={x}>
            <Punto cx={x} cy={a[i]} r={2.5} t="a" />
            <Punto cx={x} cy={p[i]} r={3} t="p" />
            {o?.cifras && <Valor x={x - 5} y={p[i] - 9} w={10} />}
            <Rotulo x={x - 6} y={92} w={12} />
          </g>
        ))}
      </>
    );
  },
  // Serie: mediciones en el tiempo, la vigente en el principal (p91).
  // Con cifras (maqueta, por defecto), un rótulo sobre cada punto de la serie vigente.
  p_serie_temporal: (o) => {
    const xs = [24, 52, 80, 108, 136];
    const p = [62, 54, 48, 36, 28];
    const a = [70, 68, 60, 58, 50];
    const linea = (ys: readonly number[]) => xs.map((x, i) => `${i ? "L" : "M"}${x} ${ys[i]}`).join("");
    return (
      <>
        {[30, 50, 70].map((y) => <path key={y} d={`M16 ${y}H146`} className="pulso-glifo__rejilla" />)}
        <Eje d="M16 84H146" />
        <Trazo d={linea(a)} t="a" ancho={2} />
        <Trazo d={linea(p)} t="p" ancho={2.5} />
        {xs.map((x, i) => (
          <g key={x}>
            <Punto cx={x} cy={a[i]} r={2.5} t="a" />
            <Punto cx={x} cy={p[i]} r={3} t="p" />
            {o?.cifras && <Valor x={x - 5} y={p[i] - 9} w={10} />}
            <Rotulo x={x - 6} y={88} w={12} />
          </g>
        ))}
      </>
    );
  },
  // Radar con su tabla al lado (p94).
  // Sin la tabla al costado (maqueta), el radar se centra y crece.
  p_radar: (o) => {
    const tabla = o?.tabla ?? true;
    const forma = o?.formaRadar ?? "radar";
    const n = filasDe(o?.criterios);
    // Las filas de la mini-tabla: una por criterio y a la altura de su línea o barra (`filaY`).
    const filasTabla = (ys: readonly number[], x0: number) => ys.map((y) => (
      <g key={y} data-fila-tabla={y}><Rotulo x={x0} y={y - 1.5} w={22} /><Valor x={x0 + 32} y={y - 1.75} w={12} /></g>
    ));
    if (forma !== "radar") {
      return (
        <>
          {forma === "puntos" ? <PuntosComparativos criterios={n} conTabla={tabla} /> : <BarrasComparativas criterios={n} conTabla={tabla} />}
          {tabla && filasTabla(Array.from({ length: n }, (_, i) => filaY(n, i)), 100)}
        </>
      );
    }
    // Un vértice por criterio (3 a 8; sin criterios, el pentágono del catálogo).
    const lados = o?.criterios && o.criterios > 0 ? n : 5;
    const k = Array.from({ length: lados }, (_, i) => [0.9, 0.62, 0.78, 0.5, 0.7][i % 5]);
    return (
      <>
        <Radar cx={tabla ? 50 : 80} cy={tabla ? 52 : 50} r={tabla ? 34 : 40} lados={lados} ejes series={[{ k, t: "p" }]} />
        {tabla && <Barra x={98} y={18} w={48} h={9} t="p" rx={1} />}
        {tabla && filasTabla(Array.from({ length: lados }, (_, i) => r2(32 + (48 / lados) * (i + 0.5))), 100)}
      </>
    );
  },
  // Citas representativas (TXT-4): tres citas, cada una con su comilla en el acento y dos líneas de texto.
  p_citas: () => (
    <>
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <Barra x={16} y={14 + i * 28} w={8} h={8} t="p" rx={2} />
          <Rotulo x={32} y={14 + i * 28} w={110} />
          <Rotulo x={32} y={22 + i * 28} w={80} />
        </g>
      ))}
    </>
  ),
  // Nube de palabras: el tamaño es la frecuencia (p100).
  // Con el ranking (maqueta, por defecto), la nube a la izquierda y las diez más dichas a la derecha.
  p_nube_palabras: (o) => o?.ranking ? (
    <>
      <g transform="translate(6 0) translate(2 20) scale(0.62)">
        <Barra x={44} y={42} w={72} h={14} t="p" rx={3} />
        <Barra x={22} y={22} w={44} h={10} t="a" rx={3} />
        <Barra x={76} y={20} w={52} h={9} t="e2" rx={3} />
        <Barra x={18} y={64} w={36} h={8} t="e3" rx={3} />
        <Barra x={62} y={66} w={58} h={11} t="a" rx={3} />
        <Barra x={24} y={46} w={14} h={6} t="n" rx={3} />
      </g>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <g key={i}>
          <Rotulo x={110} y={16 + i * 12} w={20} />
          <Barra x={110} y={20.5 + i * 12} w={36 - i * 5} h={3} t={i === 0 ? "p" : "a"} rx={1} />
        </g>
      ))}
    </>
  ) : (
    <>
      <Barra x={44} y={42} w={72} h={14} t="p" rx={3} />
      <Barra x={22} y={22} w={44} h={10} t="a" rx={3} />
      <Barra x={76} y={20} w={52} h={9} t="e2" rx={3} />
      <Barra x={18} y={64} w={36} h={8} t="e3" rx={3} />
      <Barra x={62} y={66} w={58} h={11} t="a" rx={3} />
      <Barra x={126} y={46} w={20} h={7} t="e3" rx={3} />
      <Barra x={24} y={46} w={14} h={6} t="n" rx={3} />
      <Barra x={98} y={84} w={30} h={6} t="n" rx={3} />
    </>
  ),
  // Cobertura territorial: el distrito con el marcador (p105).
  p_mapa_cobertura_territorial: () => (
    <>
      <path d="M38 22L66 10L104 16L124 40L116 74L80 90L46 82L30 54Z" className="pulso-glifo__territorio" />
      <path d="M80 72C70 60 64 51 64 44A16 16 0 0 1 96 44C96 51 90 60 80 72ZM74 44A6 6 0 1 0 86 44A6 6 0 1 0 74 44Z"
        className="pulso-glifo__p" fillRule="evenodd" />
    </>
  ),
  // Resultado por distrito: cada zona con la intensidad de su valor (p106).
  p_mapa_resultado_distrital: () => (
    <>
      <path d="M38 22L66 10L72 44L30 46Z" className="pulso-glifo__e3" />
      <path d="M66 10L104 16L112 40L72 44Z" className="pulso-glifo__p" />
      <path d="M30 46L72 44L68 86L46 82Z" className="pulso-glifo__e2" />
      <path d="M72 44L112 40L124 44L116 74L80 90L68 86Z" className="pulso-glifo__e4" />
      <path d="M38 22L66 10L104 16L124 44L116 74L80 90L46 82L30 46Z" className="pulso-glifo__contorno" />
      <Leyenda x={128} y={20} tonos={["p"]} />
      <Leyenda x={128} y={32} tonos={["e2"]} />
      <Leyenda x={128} y={44} tonos={["e4"]} />
    </>
  ),
  // Distribución de encuestados: el mapa por zonas, un punto de referencia y las áreas en barras al costado (CCSS 2026).
  p_mapa_distribucion: () => (
    <>
      <path d="M22 26L48 14L54 46L16 48Z" className="pulso-glifo__p" />
      <path d="M16 48L54 46L50 84L30 80Z" className="pulso-glifo__e2" />
      <path d="M48 14L74 22L80 50L54 46Z" className="pulso-glifo__e4" />
      <path d="M54 46L80 50L72 82L50 84Z" className="pulso-glifo__e3" />
      <path d="M22 26L48 14L74 22L80 50L72 82L50 84L30 80L16 48Z" className="pulso-glifo__contorno" />
      <circle cx={44} cy={52} r={4} className="pulso-glifo__p" />
      <rect x={98} y={20} width={56} height={9} className="pulso-glifo__p" />
      <rect x={98} y={36} width={40} height={9} className="pulso-glifo__e4" />
      <rect x={98} y={52} width={28} height={9} className="pulso-glifo__e3" />
      <rect x={98} y={68} width={16} height={9} className="pulso-glifo__e2" />
    </>
  ),
  // Cifra destacada: el número manda y su rótulo lo explica (p17–18, 172–175).
  p_cifra: (o) => (
    <>
      {o?.sinCifras ? <Barra x={56} y={34} w={48} h={20} t="p" rx={3} /> : <Cifra x={80} y={58} tam={36} texto="31%" />}
      <Rotulo x={50} y={68} w={60} />
      <Rotulo x={60} y={74} w={40} />
    </>
  ),
  // Tabla editable: cabecera en el principal y filas con sus cifras (p197).
  // Con el umbral en rojo (maqueta), las cifras bajo el umbral se pintan en rojo.
  p_tabla: (o) => (
    <>
      <rect x={16} y={12} width={128} height={76} rx={3} className="pulso-glifo__contorno" />
      <Barra x={16} y={12} w={128} h={13} t="p" rx={3} />
      {[25, 41, 57, 73].map((y) => <path key={y} d={`M16 ${y}H144`} className="pulso-glifo__rejilla" />)}
      <path d="M62 25V88" className="pulso-glifo__rejilla" />
      {[31, 47, 63, 79].map((y) => (
        <g key={y}>
          <Rotulo x={22} y={y} w={32} />
          <Valor x={72} y={y - 0.25} w={14} />
          <Valor x={100} y={y - 0.25} w={14} rojo={!!o?.rojo && y === 47} />
          <Valor x={124} y={y - 0.25} w={12} rojo={!!o?.rojo && y === 79} />
        </g>
      ))}
    </>
  ),
  // Mapa de calor por cruce (L10-6 y L10-10, CCSS Perfil): el Total y cada grupo del cruce en filas, las opciones de la
  // pregunta en columnas, más intensa la celda mayor; la columna Top Two Box aparte, tras un filete y en verde.
  p_heatmap_cruce: (o) => {
    const valores = [[3, 4, 2, 1], [4, 3, 2, 1], [2, 4, 3, 1], [3, 3, 2, 2]];
    const ttb = o?.ttb ?? true;
    const paso = ttb ? 20 : 24;
    const ancho = paso - 2;
    const finCeldas = 46 + 4 * paso;
    return (
      <>
        {[0, 1, 2, 3].map((j) => <Rotulo key={j} x={46 + j * paso + 3} y={10} w={ancho - 6} />)}
        {valores.map((fila, i) => {
          const y = 18 + i * 18 + (i > 0 ? 3 : 0);
          return (
            <g key={i}>
              <Rotulo x={12} y={y + 6.5} w={i === 0 ? 18 : 28} />
              {fila.map((v, j) => (
                <Barra key={j} x={46 + j * paso} y={y} w={ancho} h={16} t={(["e4", "e3", "e2", "e1"] as const)[v - 1]} rx={1} />
              ))}
              {ttb && <Valor x={finCeldas + 8} y={y + 6.25} w={14} verde />}
            </g>
          );
        })}
        <path d={`M12 37.5H${finCeldas - 2}`} className="pulso-glifo__rejilla" />
        {ttb && <path d={`M${finCeldas + 3} 8V90`} className="pulso-glifo__rejilla" />}
      </>
    );
  },
};

export const GLIFOS_GRAFICO = GLIFOS;

export function dibujoGlifo(tipo: string): DibujoGlifo | null {
  return GLIFOS[tipo] ?? null;
}
