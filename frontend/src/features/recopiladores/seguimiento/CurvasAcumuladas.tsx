// Curvas acumuladas de completas desde el envío (0 a 72 horas), una línea por
// serie, en SVG propio. Las marcas de 2 y 24 horas son las de las tarjetas. La
// escala de porcentaje se comparte entre series para que se puedan comparar.

import type { ResultadoDeSerie } from "../../../api/mailMedicion";
import { formatoPct } from "./modeloSeguimiento";
import {
  HORAS_DE_LA_CURVA,
  LIENZO_CURVAS as L,
  escalaDePct,
  estiloDeSerie,
  maximoDeCurvas,
  trazoDeCurva,
  xDeHoras,
  yDePct,
} from "./modeloMedicion";

const MARCAS_X = [0, 12, 24, 36, 48, 60, 72];
const REFERENCIAS = [2, 24];

export function CurvasAcumuladas({ series }: { series: readonly ResultadoDeSerie[] }) {
  const { tope, marcas } = escalaDePct(maximoDeCurvas(series));
  const resumen = series
    .map((s) => `${s.nombre}: ${formatoPct(s.curva.find((p) => p.horas === 24)?.pct ?? null)} a 24 horas`)
    .join("; ");
  return (
    <figure className="rec-med-grafico" aria-labelledby="rec-med-curvas-titulo">
      <figcaption id="rec-med-curvas-titulo" className="rec-seg-subtitulo">Completas acumuladas desde el envío</figcaption>
      <svg
        className="rec-med-curvas"
        viewBox={`0 0 ${L.ancho} ${L.alto}`}
        role="img"
        aria-label={`Completas acumuladas de 0 a ${HORAS_DE_LA_CURVA} horas. ${resumen}.`}
      >
        {marcas.map((m) => (
          <g key={`y${m}`}>
            <line className="rec-med-eje-guia" x1={L.izq} x2={L.ancho - L.der} y1={yDePct(m, tope)} y2={yDePct(m, tope)} />
            <text className="rec-med-eje-texto" x={L.izq - 6} y={yDePct(m, tope) + 4} textAnchor="end">{`${m} %`}</text>
          </g>
        ))}
        {REFERENCIAS.map((h) => (
          <line key={`r${h}`} className="rec-med-eje-referencia" x1={xDeHoras(h)} x2={xDeHoras(h)} y1={L.arr} y2={L.alto - L.aba} />
        ))}
        {MARCAS_X.map((h) => (
          <text key={`x${h}`} className="rec-med-eje-texto" x={xDeHoras(h)} y={L.alto - 10} textAnchor="middle">{`${h} h`}</text>
        ))}
        {series.map((s, i) => {
          const { color, trazo } = estiloDeSerie(i);
          return (
            <path
              key={s.id}
              className="rec-med-curva"
              d={trazoDeCurva(s.curva, tope)}
              style={{ stroke: color }}
              strokeDasharray={trazo || undefined}
            />
          );
        })}
      </svg>
      <Leyenda series={series} />
    </figure>
  );
}

export function Leyenda({ series }: { series: readonly Pick<ResultadoDeSerie, "id" | "nombre">[] }) {
  return (
    <ul className="rec-med-leyenda" aria-label="Series">
      {series.map((s, i) => {
        const { color, trazo } = estiloDeSerie(i);
        return (
          <li key={s.id}>
            <svg width="22" height="10" aria-hidden>
              <line x1="1" x2="21" y1="5" y2="5" style={{ stroke: color }} strokeWidth={3} strokeDasharray={trazo || undefined} />
            </svg>
            {s.nombre}
          </li>
        );
      })}
    </ul>
  );
}
