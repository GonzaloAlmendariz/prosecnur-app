// Los gráficos de la lámina del formato (LaminaDeFormato.tsx), dibujados con lo que el formato dice: barras con barra de
// fondo o con guías, categorías en barras o en columnas, torta o dona, escalas y sí o no. Los datos son los del estudio
// (ejemploDelEstudio.ts): una pregunta real con sus porcentajes. Sin datos, la forma del gráfico sin cifras ni rótulos;
// nunca cifras inventadas (decisión del 2026-12-02).

import type { BarraEjemplo } from "./ejemploDelEstudio";
import type { AparienciaFormato, GraficoMaqueta } from "./modeloFormato";
import { porcentaje } from "./modeloFormato";

/** La forma de cada gráfico cuando no hay datos: proporciones para dibujar, que no se escriben. */
const FORMA_BARRAS = [86, 62, 41, 23, 12] as const;
const FORMA_TORTA = [52, 27, 14, 7] as const;
const FORMA_ESCALA = [[6, 9, 20, 35, 30], [4, 11, 25, 38, 22], [10, 15, 22, 30, 23]] as const;
const FORMA_SINO = [78, 22] as const;
/** Pista, guías y rótulos: tintas fijas del dibujo del motor, no de la paleta del formato. */
const PISTA = "#e3e7ef";
const GUIA = "#e3e3e3";
const EJE = "#d0d0d0";
const ROTULO = "#333333";

type F = AparienciaFormato;
/** Una fila del gráfico: con datos lleva rótulo y cifra; sin datos, sólo su largo. */
type Fila = { etiqueta: string | null; pct: number; cifra: boolean };

const filas = (datos: readonly BarraEjemplo[] | undefined, forma: readonly number[]): Fila[] =>
  datos?.length
    ? datos.map((d) => ({ etiqueta: d.etiqueta, pct: d.pct, cifra: true }))
    : forma.map((pct) => ({ etiqueta: null, pct, cifra: false }));

/** Un rótulo largo se corta en la última palabra que cabe: la miniatura no tiene espacio para partirlo en líneas. */
const corto = (t: string, max: number) => {
  if (t.length <= max) return t;
  const cabe = t.slice(0, max);
  const espacio = cabe.lastIndexOf(" ");
  return (espacio > max / 2 ? cabe.slice(0, espacio) : cabe).trimEnd();
};

function Barras({ f, datos }: { f: F; datos?: readonly BarraEjemplo[] }) {
  const fs = filas(datos, FORMA_BARRAS);
  const conRotulos = fs.some((x) => x.etiqueta);
  const W = 600, H = 260, x0 = conRotulos ? 170 : 20, w = W - x0 - 60, h = H / fs.length, g = f.graf;
  return (
    <>
      {g.guias && [0, 1, 2, 3, 4].map((i) => <line key={`g${i}`} x1={x0 + (w * i) / 4} y1={0} x2={x0 + (w * i) / 4} y2={H} stroke={GUIA} />)}
      {fs.map((x, i) => {
        const y = i * h + h * 0.18, bh = h * 0.62;
        return (
          <g key={i}>
            {x.etiqueta && <text x={x0 - 10} y={y + bh * 0.68} textAnchor="end" fontSize={15} fill={ROTULO}>{corto(x.etiqueta, 20)}</text>}
            {g.pista && <rect x={x0} y={y} width={w} height={bh} fill={PISTA} />}
            <rect x={x0} y={y} width={(w * x.pct) / 100} height={bh} fill={g.principal} />
            <CifraDeBarra x={x} f={f} x0={x0} largo={(w * x.pct) / 100} y={y + bh * 0.68} />
          </g>
        );
      })}
    </>
  );
}

/** Blanco sobre una barra oscura y tinta sobre una clara. */
const tintaSobre = (hex: string): string => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? ROTULO : "#FFFFFF";
};

/** El porcentaje de una barra: dentro, y al lado cuando la barra es corta, como en la lámina (lamina_inicio.R). */
function CifraDeBarra({ x, f, x0, largo, y }: { x: Fila; f: F; x0: number; largo: number; y: number }) {
  if (!x.cifra) return null;
  const dentro = largo > 60;
  return (
    <text x={x0 + largo + (dentro ? -10 : 8)} y={y} textAnchor={dentro ? "end" : "start"} fontSize={15} fontWeight={700}
      fill={dentro ? tintaSobre(f.graf.principal) : f.graf.cifras}>{porcentaje(x.pct, f)}</text>
  );
}

/** Lista ordenada: de mayor a menor, una barra por categoría con su cifra dentro, como en la lámina (2026-12-29). */
function Ranking({ f, datos }: { f: F; datos?: readonly BarraEjemplo[] }) {
  const fs = [...filas(datos, FORMA_BARRAS)].sort((a, b) => b.pct - a.pct);
  const conRotulos = fs.some((x) => x.etiqueta);
  const W = 600, H = 260, x0 = conRotulos ? 170 : 20, w = W - x0 - 70, h = H / fs.length, g = f.graf;
  return (
    <>
      {g.guias && [0, 1, 2, 3, 4].map((i) => <line key={`g${i}`} x1={x0 + (w * i) / 4} y1={0} x2={x0 + (w * i) / 4} y2={H} stroke={GUIA} />)}
      {fs.map((x, i) => {
        const cy = i * h + h / 2, xf = x0 + (w * x.pct) / 100;
        return (
          <g key={i}>
            {x.etiqueta && <text x={x0 - 10} y={cy + 5} textAnchor="end" fontSize={15} fill={ROTULO}>{corto(x.etiqueta, 20)}</text>}
            <rect x={x0} y={cy - h * 0.31} width={xf - x0} height={h * 0.62} fill={g.principal} />
            <CifraDeBarra x={x} f={f} x0={x0} largo={xf - x0} y={cy + 5} />
          </g>
        );
      })}
    </>
  );
}

function Columnas({ f, datos }: { f: F; datos?: readonly BarraEjemplo[] }) {
  const fs = filas(datos, FORMA_BARRAS);
  const W = 600, H = 260, w = (W - 20) / fs.length, g = f.graf;
  const tope = Math.max(...fs.map((x) => x.pct), 1);
  return (
    <>
      <line x1={10} y1={H - 34} x2={W - 10} y2={H - 34} stroke={EJE} />
      {fs.map((x, i) => {
        const hh = ((H - 70) * x.pct) / tope, cx = 10 + i * w + w * 0.2;
        return (
          <g key={i}>
            <rect x={cx} y={H - 34 - hh} width={w * 0.6} height={hh} fill={g.principal} />
            {x.cifra && <text x={cx + w * 0.3} y={H - 40 - hh} textAnchor="middle" fontSize={15} fontWeight={700} fill={g.cifras}>{porcentaje(x.pct, f)}</text>}
            {x.etiqueta && <text x={cx + w * 0.3} y={H - 14} textAnchor="middle" fontSize={13} fill={ROTULO}>{corto(x.etiqueta, 14)}</text>}
          </g>
        );
      })}
    </>
  );
}

function Torta({ f, dona, datos }: { f: F; dona: boolean; datos?: readonly BarraEjemplo[] }) {
  const g = f.graf, cx = 150, cy = 130, r = 105;
  const fs = filas(datos?.slice(0, 4), FORMA_TORTA);
  const total = fs.reduce((s, x) => s + x.pct, 0) || 1;
  const punto = (t: number) => `${cx + r * Math.cos(t)},${cy + r * Math.sin(t)}`;
  let a = -Math.PI / 2;
  const porciones = fs.map((x, i) => {
    const b = a + (x.pct / total) * Math.PI * 2;
    const d = `M${cx},${cy} L${punto(a)} A${r},${r} 0 ${b - a > Math.PI ? 1 : 0} 1 ${punto(b)} Z`;
    a = b;
    return <path key={i} d={d} fill={g.categorias[i % g.categorias.length]} stroke="#ffffff" strokeWidth={2} />;
  });
  return (
    <>
      {porciones}
      {dona && <circle cx={cx} cy={cy} r={r * 0.6} fill={f.lamina.fondo} />}
      {fs.map((x, i) => (
        <g key={`l${i}`}>
          <rect x={300} y={70 + i * 32} width={16} height={16} fill={g.categorias[i % g.categorias.length]} />
          {x.etiqueta && <text x={326} y={84 + i * 32} fontSize={15} fill={ROTULO}>{corto(x.etiqueta, 24)}</text>}
        </g>
      ))}
    </>
  );
}

/** Las escalas no tienen todavía una batería real que leer: se dibuja su forma, sin rótulos ni cifras. */
function Escala({ f }: { f: F }) {
  const g = f.graf;
  return (
    <>
      {FORMA_ESCALA.map((p, i) => {
        let x = 60;
        return (
          <g key={i}>
            {p.map((v, j) => {
              const w = (480 * v) / 100;
              const rect = <rect key={j} x={x} y={20 + i * 62} width={w} height={38} fill={g.escala[j % g.escala.length]} />;
              x += w;
              return rect;
            })}
          </g>
        );
      })}
      {g.escala.map((c, j) => <rect key={`l${j}`} x={60 + j * 96} y={222} width={14} height={14} fill={c} />)}
    </>
  );
}

function SiNo({ f, datos }: { f: F; datos?: readonly BarraEjemplo[] }) {
  const g = f.graf;
  const fs = filas(datos?.slice(0, 2), FORMA_SINO);
  return (
    <>
      {g.guias && [0, 1, 2, 3, 4].map((i) => <line key={`g${i}`} x1={100 + (440 * i) / 4} y1={0} x2={100 + (440 * i) / 4} y2={240} stroke={GUIA} />)}
      {fs.map((x, i) => {
        const y = 30 + i * 110;
        return (
          <g key={i}>
            {x.etiqueta && <text x={86} y={y + 42} textAnchor="end" fontSize={17} fontWeight={700} fill={ROTULO}>{corto(x.etiqueta, 8)}</text>}
            {g.pista && <rect x={100} y={y} width={440} height={64} fill={PISTA} />}
            <rect x={100} y={y} width={(440 * x.pct) / 100} height={64} fill={g.sino[i % 2]} />
            {x.cifra && <text x={108 + (440 * x.pct) / 100} y={y + 40} fontSize={16} fontWeight={700} fill={g.cifras}>{porcentaje(x.pct, f)}</text>}
          </g>
        );
      })}
    </>
  );
}

export function GraficoDeFormato({ f, grafico, dona, datos }: {
  f: F;
  grafico: GraficoMaqueta;
  dona?: boolean;
  /** Las categorías de una pregunta real con su porcentaje; sin ellas, la forma sin cifras ni rótulos. */
  datos?: readonly BarraEjemplo[];
}) {
  let cuerpo;
  if (grafico === "barras") cuerpo = <Barras f={f} datos={datos} />;
  else if (grafico === "categoricas") cuerpo = f.graf.categoricas === "columnas" ? <Columnas f={f} datos={datos} /> : <Barras f={f} datos={datos} />;
  else if (grafico === "torta") cuerpo = <Torta f={f} dona={dona ?? f.graf.torta === "dona"} datos={datos} />;
  else if (grafico === "escala") cuerpo = <Escala f={f} />;
  else if (grafico === "ranking") cuerpo = <Ranking f={f} datos={datos} />;
  else cuerpo = <SiNo f={f} datos={datos} />;
  return (
    <svg viewBox="0 0 600 260" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      {cuerpo}
    </svg>
  );
}
