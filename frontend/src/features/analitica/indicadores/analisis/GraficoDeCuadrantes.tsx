// El gráfico de cuadrantes (prototipo, `dibCuadrantes`; capturas 15 y 16): los
// puntos sobre dos medidas, los cortes punteados y el nombre de cada
// cuadrante en su esquina. Dibuja lo que calcula `cuadrantes()`; los colores
// son tokens del sistema. Una tabla para el lector de pantalla trae los datos.

import type { ResultadoCuadrantes } from "./modeloDeAnalisis";
import { formatoNumero } from "../modeloDeIndicadores";

const W = 640;
const H = 400;
const M = { l: 48, r: 16, t: 14, b: 36 };

function numero(v: number): string {
  return formatoNumero(v, Math.abs(v) < 10 && !Number.isInteger(v) ? 2 : 1);
}

export function GraficoDeCuadrantes({ r }: { r: ResultadoCuadrantes }) {
  const { puntos, corteX, corteY } = r;
  if (!puntos.length || corteX === null || corteY === null) return null;
  // El corte va al centro de su eje: los cuatro cuadrantes miden lo mismo y sus nombres caben.
  const ext = (vs: number[], c: number): [number, number] => {
    const media = Math.max(...vs.map((v) => Math.abs(v - c)), 0) * 1.15 || 1;
    return [c - media, c + media];
  };
  const [x0, x1] = ext(puntos.map((p) => p.x), corteX);
  const [y0, y1] = ext(puntos.map((p) => p.y), corteY);
  const X = (v: number) => M.l + ((v - x0) / (x1 - x0)) * (W - M.l - M.r);
  const Y = (v: number) => H - M.b - ((v - y0) / (y1 - y0)) * (H - M.t - M.b);
  const px = X(corteX);
  const py = Y(corteY);
  // El nombre de cada cuadrante se parte en líneas que caben en su ancho: se lee entero, sin recorte.
  const anchoDe = [px - M.l, W - M.r - px, px - M.l, W - M.r - px];
  const lineas = (k: 0 | 1 | 2 | 3): string[] => {
    const cabe = Math.max(8, Math.floor((anchoDe[k] - 16) / 6.6));
    const out: string[] = [];
    for (const palabra of r.nombres[k].split(/\s+/)) {
      const ultima = out[out.length - 1];
      if (ultima !== undefined && `${ultima} ${palabra}`.length <= cabe) out[out.length - 1] = `${ultima} ${palabra}`;
      else out.push(palabra);
    }
    return out;
  };
  const nombre = (k: 0 | 1 | 2 | 3, x: number, y: number, abajo: boolean, fin: boolean) => {
    const ls = lineas(k);
    const y0 = abajo ? y - (ls.length - 1) * 14 : y;
    return (
      <text className="ind-cq-nombre" x={x} y={y0} textAnchor={fin ? "end" : "start"}>
        {ls.map((l, i) => <tspan key={i} x={x} dy={i === 0 ? 0 : 14}>{l}</tspan>)}
      </text>
    );
  };
  const puestos: { x: number; y: number }[] = [];
  const etiquetas = [...puntos].sort((a, b) => Y(a.y) - Y(b.y)).map((p) => {
    const cx = X(p.x);
    const cy = Y(p.y);
    const derecha = cx > W - 170;
    let ty = cy + 3.5;
    while (puestos.some((q) => Math.abs(q.y - ty) < 12 && Math.abs(q.x - cx) < 170)) ty += 12;
    puestos.push({ x: cx, y: ty });
    return { p, cx, cy, ty, derecha };
  });
  return (
    <div className="ind-cuadrantes">
      <svg className="ind-cuadrantes-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Cuadrantes de ${r.ejeX} y ${r.ejeY}`}>
        <rect className="ind-cq ind-cq--0" x={M.l} y={M.t} width={px - M.l} height={py - M.t} />
        <rect className="ind-cq ind-cq--1" x={px} y={M.t} width={W - M.r - px} height={py - M.t} />
        <rect className="ind-cq ind-cq--2" x={M.l} y={py} width={px - M.l} height={H - M.b - py} />
        <rect className="ind-cq ind-cq--3" x={px} y={py} width={W - M.r - px} height={H - M.b - py} />
        {nombre(0, M.l + 8, M.t + 15, false, false)}
        {nombre(1, W - M.r - 8, M.t + 15, false, true)}
        {nombre(2, M.l + 8, H - M.b - 8, true, false)}
        {nombre(3, W - M.r - 8, H - M.b - 8, true, true)}
        <line className="ind-cq-corte" x1={px} y1={M.t} x2={px} y2={H - M.b} />
        <line className="ind-cq-corte" x1={M.l} y1={py} x2={W - M.r} y2={py} />
        <text className="ind-cq-eje-valor" x={px} y={H - M.b + 13} textAnchor="middle">{numero(corteX)}</text>
        <text className="ind-cq-eje-valor" x={M.l - 5} y={py + 3} textAnchor="end">{numero(corteY)}</text>
        <text className="ind-cq-eje" x={M.l + (W - M.l - M.r) / 2} y={H - 4} textAnchor="middle">{r.ejeX}</text>
        <text className="ind-cq-eje" transform={`translate(12 ${M.t + (H - M.t - M.b) / 2}) rotate(-90)`} textAnchor="middle">{r.ejeY}</text>
        {etiquetas.map(({ p, cx, cy, ty, derecha }) => (
          <g key={p.clave}>
            <circle className="ind-cq-punto" cx={cx} cy={cy} r={5}>
              <title>{`${p.nombre}: ${numero(p.x)} y ${numero(p.y)}`}</title>
            </circle>
            <text className="ind-cq-etiqueta" x={cx + (derecha ? -8 : 8)} y={ty} textAnchor={derecha ? "end" : "start"}>{p.nombre}</text>
          </g>
        ))}
      </svg>
      <div className="pulso-sr-only" role="table" aria-label="Puntos de los cuadrantes">
        {puntos.map((p) => (
          <div role="row" key={p.clave}>
            <span role="rowheader">{p.nombre}</span>
            <span role="cell">{numero(p.x)}</span>
            <span role="cell">{numero(p.y)}</span>
            <span role="cell">{r.nombres[p.cuadrante]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
